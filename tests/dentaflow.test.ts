import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fromZonedTime } from "date-fns-tz";
import {
  assertTenantOwnership,
  AuthError,
  requireRole,
  resolveTenantClinicId,
  type SessionPayload,
} from "@/lib/auth";
import {
  computeFreeSlotsForDay,
  SlotConflictError,
} from "@/lib/booking";
import { decryptSecret, encryptSecret, hashPassword, verifyPassword } from "@/lib/crypto";
import { fallbackReceptionistReply, ReceptionistIntentSchema } from "@/lib/ai-receptionist";
import { extractPainTriage, fallbackPainTriage, PainTriageSchema } from "@/lib/triage";
import {
  buildTemplatePayload,
  verifyMetaWebhookSignature,
} from "@/lib/whatsapp";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { isHandoffTrigger } from "@/lib/state-machine";

// ============================================================================
// In-Memory Transactional Mock for Prisma (enforces partial unique index
// semantics for concurrency, idempotency, hold expiry & reschedule atomicity)
// ============================================================================

const ACTIVE_STATUSES = new Set([
  "PENDING_PAYMENT",
  "CONFIRMED",
  "DEPOSIT_PAID",
  "IN_CHAIR",
]);

interface MockAppointment {
  id: string;
  clinicId: string;
  bookingCode: string;
  patientId: string;
  doctorId: string;
  serviceId: string;
  slotStart: Date;
  slotEnd: Date;
  status: string;
  priceInr: number;
  depositAmountInr: number;
  holdExpiresAt: Date | null;
  reminderSentAt: Date | null;
  paymentMethod: string | null;
  source: string;
  triageHasPain: boolean;
  triageSeverity: string;
  triageLocation: string | null;
  triageSummary: string | null;
  triageRawNote: string | null;
  cancelReason: string | null;
  patient: { id: string; name: string; phone: string };
  doctor: { id: string; name: string };
  service: { id: string; name: string; durationMins: number };
  clinic: {
    id: string;
    name: string;
    timezone: string;
    waPhoneNumberId: string;
    waAccessTokenEncrypted: string | null;
    reminderTemplateName: string;
    recallTemplateName: string;
  };
}

const state = {
  bookingCounter: 1040,
  appointments: [] as MockAppointment[],
  payments: [] as Array<{ id: string; appointmentId: string; status: string }>,
  webhookEvents: new Set<string>(),
  conversations: new Map<string, { id: string; clinicId: string; waPhone: string; aiPaused: boolean; state: string; contextJson: Record<string, unknown>; unreadCount: number; aiHandled: boolean; pausedReason: string | null }>(),
  messages: [] as Array<{ id: string; conversationId: string; direction: string; senderKind: string; body: string }>,
  txLock: Promise.resolve(),
};

function resetState() {
  state.bookingCounter = 1040;
  state.appointments = [];
  state.payments = [];
  state.webhookEvents.clear();
  state.conversations.clear();
  state.messages = [];
  state.txLock = Promise.resolve();
}

function hasActiveConflict(doctorId: string, start: Date, end: Date, excludeId?: string) {
  return state.appointments.some(
    (a) =>
      a.id !== excludeId &&
      a.doctorId === doctorId &&
      ACTIVE_STATUSES.has(a.status) &&
      a.slotStart.getTime() < end.getTime() &&
      a.slotEnd.getTime() > start.getTime()
  );
}

const mockClinic = {
  id: "clinic-a",
  name: "Bright Smile Dental",
  address: "12 MG Road",
  city: "Bengaluru",
  timezone: "Asia/Kolkata",
  googleMapsUrl: "https://maps.google.com/?q=bright-smile",
  waPhoneNumberId: "phone-123",
  waAccessTokenEncrypted: null,
  razorpayKeyId: null,
  razorpayKeySecretEncrypted: null,
  reminderTemplateName: "appointment_reminder_24h",
  recallTemplateName: "dental_recall_6m",
  holidaysJson: ["2027-01-26"],
  isActive: true,
};

const mockDoctor = {
  id: "doc-sara",
  clinicId: "clinic-a",
  name: "Dr. Sara Malik",
  qualification: "MDS",
  specialization: "General Dentistry",
  slotBufferMins: 0,
  isActive: true,
  schedules: [
    {
      dayOfWeek: 2, // Tuesday
      startTime: "09:00",
      endTime: "18:00",
      breakStart: "13:00",
      breakEnd: "14:00",
      isActive: true,
    },
  ],
  leaves: [],
};

const mockService = {
  id: "svc-checkup",
  clinicId: "clinic-a",
  name: "Checkup + Cleaning",
  durationMins: 30,
  priceInr: 800,
  depositAmountInr: 200,
  isActive: true,
};

const mockPatient = {
  id: "pat-1",
  clinicId: "clinic-a",
  name: "Aarav Mehta",
  phone: "919876543210",
};

vi.mock("@/lib/db", () => {
  const prismaMock = {
    clinic: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) =>
        where.id === mockClinic.id ? mockClinic : null
      ),
      findUnique: vi.fn(async ({ where }: { where: { id?: string } }) =>
        where.id === mockClinic.id ? mockClinic : null
      ),
      update: vi.fn(async () => {
        state.bookingCounter += 1;
        return { bookingCounter: state.bookingCounter };
      }),
    },
    doctor: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; clinicId?: string } }) =>
        where.id === mockDoctor.id && where.clinicId === mockDoctor.clinicId ? mockDoctor : null
      ),
      findMany: vi.fn(async () => [mockDoctor]),
    },
    service: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; clinicId?: string } }) =>
        where.id === mockService.id && where.clinicId === mockService.clinicId ? mockService : null
      ),
      findMany: vi.fn(async () => [mockService]),
    },
    patient: {
      upsert: vi.fn(async () => mockPatient),
    },
    appointment: {
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        return (
          state.appointments.find((a) => {
            if (typeof where.id === "string" && a.id !== where.id) return false;
            if (where.clinicId && a.clinicId !== where.clinicId) return false;
            if (where.doctorId && a.doctorId !== where.doctorId) return false;
            if (
              where.status &&
              typeof where.status === "object" &&
              "in" in (where.status as Record<string, unknown>)
            ) {
              const allowed = (where.status as { in: string[] }).in;
              if (!allowed.includes(a.status)) return false;
            }
            if (where.id && typeof where.id === "object" && "not" in (where.id as Record<string, unknown>)) {
              if (a.id === (where.id as { not: string }).not) return false;
            }
            if (
              where.slotStart &&
              typeof where.slotStart === "object" &&
              "lt" in (where.slotStart as Record<string, unknown>)
            ) {
              const lt = (where.slotStart as { lt: Date }).lt;
              if (!(a.slotStart.getTime() < lt.getTime())) return false;
            }
            if (
              where.slotEnd &&
              typeof where.slotEnd === "object" &&
              "gt" in (where.slotEnd as Record<string, unknown>)
            ) {
              const gt = (where.slotEnd as { gt: Date }).gt;
              if (!(a.slotEnd.getTime() > gt.getTime())) return false;
            }
            return true;
          }) ?? null
        );
      }),
      findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) =>
        state.appointments.filter((a) => {
          if (where.clinicId && a.clinicId !== where.clinicId) return false;
          if (where.doctorId && a.doctorId !== where.doctorId) return false;
          if (
            where.status &&
            typeof where.status === "object" &&
            "in" in (where.status as Record<string, unknown>)
          ) {
            const allowed = (where.status as { in: string[] }).in;
            if (!allowed.includes(a.status)) return false;
          }
          return true;
        })
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const start = data.slotStart as Date;
        const end = data.slotEnd as Date;
        if (hasActiveConflict(data.doctorId as string, start, end)) {
          throw new Error("Unique constraint failed: appointments_active_doctor_slot_uidx");
        }
        const row: MockAppointment = {
          id: `appt-${state.appointments.length + 1}`,
          clinicId: data.clinicId as string,
          bookingCode: data.bookingCode as string,
          patientId: data.patientId as string,
          doctorId: data.doctorId as string,
          serviceId: data.serviceId as string,
          slotStart: start,
          slotEnd: end,
          status: data.status as string,
          priceInr: data.priceInr as number,
          depositAmountInr: data.depositAmountInr as number,
          holdExpiresAt: (data.holdExpiresAt as Date | null) ?? null,
          reminderSentAt: null,
          paymentMethod: (data.paymentMethod as string | null) ?? null,
          source: (data.source as string) ?? "WHATSAPP",
          triageHasPain: Boolean(data.triageHasPain),
          triageSeverity: (data.triageSeverity as string) ?? "NONE",
          triageLocation: (data.triageLocation as string | null) ?? null,
          triageSummary: (data.triageSummary as string | null) ?? null,
          triageRawNote: (data.triageRawNote as string | null) ?? null,
          cancelReason: null,
          patient: mockPatient,
          doctor: mockDoctor,
          service: mockService,
          clinic: mockClinic,
        };
        state.appointments.push(row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const target = state.appointments.find((a) => a.id === where.id);
        if (!target) throw new Error("Not found");
        Object.assign(target, data);
        return target;
      }),
    },
    payment: {
      updateMany: vi.fn(async ({ where, data }: { where: { appointmentId: string; status: string }; data: { status: string } }) => {
        let count = 0;
        for (const p of state.payments) {
          if (p.appointmentId === where.appointmentId && p.status === where.status) {
            p.status = data.status;
            count += 1;
          }
        }
        return { count };
      }),
    },
    conversation: {
      upsert: vi.fn(async ({ where, create }: { where: { clinicId_waPhone: { clinicId: string; waPhone: string } }; create: Record<string, unknown> }) => {
        const key = `${where.clinicId_waPhone.clinicId}:${where.clinicId_waPhone.waPhone}`;
        const existing = state.conversations.get(key);
        if (existing) {
          existing.unreadCount += 1;
          return existing;
        }
        const created = {
          id: `conv-${state.conversations.size + 1}`,
          clinicId: create.clinicId as string,
          waPhone: create.waPhone as string,
          aiPaused: false,
          state: "WELCOME",
          contextJson: {},
          unreadCount: 1,
          aiHandled: true,
          pausedReason: null,
        };
        state.conversations.set(key, created);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        for (const conv of state.conversations.values()) {
          if (conv.id === where.id) {
            Object.assign(conv, data);
            return conv;
          }
        }
        throw new Error("Conversation not found");
      }),
    },
    message: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const msg = {
          id: `msg-${state.messages.length + 1}`,
          conversationId: data.conversationId as string,
          direction: data.direction as string,
          senderKind: data.senderKind as string,
          body: data.body as string,
        };
        state.messages.push(msg);
        return msg;
      }),
    },
    webhookEvent: {
      create: vi.fn(async ({ data }: { data: { provider: string; eventId: string } }) => {
        const key = `${data.provider}:${data.eventId}`;
        if (state.webhookEvents.has(key)) {
          throw new Error("Unique constraint failed: webhook_events_provider_event_id_key");
        }
        state.webhookEvents.add(key);
        return data;
      }),
    },
    $transaction: vi.fn(async (arg: unknown) => {
      // Serialize transactions to mimic PostgreSQL row/index locking
      let release!: () => void;
      const prev = state.txLock;
      state.txLock = new Promise<void>((r) => (release = r));
      await prev;
      try {
        if (typeof arg === "function") {
          return await (arg as (tx: unknown) => Promise<unknown>)(prismaMock);
        }
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
      } finally {
        release();
      }
    }),
  };
  return { prisma: prismaMock };
});

import {
  createAtomicBooking,
  expirePendingHold,
  rescheduleAppointmentAtomic,
} from "@/lib/booking";
import { handleInboundWhatsAppMessage } from "@/lib/state-machine";
import { processSchedulerJob } from "@/workers/scheduler";

beforeEach(() => {
  resetState();
  vi.clearAllMocks();
});

// ============================================================================
// 1. Concurrency / Race Condition
// ============================================================================
describe("1. Concurrency & Double-Booking Prevention", () => {
  it("allows exactly 1 booking when two patients race for the same (doctor_id, slot_start)", async () => {
    const slotStart = fromZonedTime("2027-01-05T16:30:00", "Asia/Kolkata");

    const results = await Promise.allSettled([
      createAtomicBooking({
        clinicId: mockClinic.id,
        patientId: "pat-1",
        doctorId: mockDoctor.id,
        serviceId: mockService.id,
        slotStart,
        paymentMethod: "PAY_AT_CLINIC",
      }),
      createAtomicBooking({
        clinicId: mockClinic.id,
        patientId: "pat-2",
        doctorId: mockDoctor.id,
        serviceId: mockService.id,
        slotStart,
        paymentMethod: "PAY_AT_CLINIC",
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const conflictErr = (rejected[0] as PromiseRejectedResult).reason;
    expect(conflictErr).toBeInstanceOf(SlotConflictError);
    expect((conflictErr as SlotConflictError).status).toBe(409);
    expect(Array.isArray((conflictErr as SlotConflictError).alternativeSlots)).toBe(true);
  });
});

// ============================================================================
// 2. Webhook Idempotency & Signature Verification
// ============================================================================
describe("2. Webhook Idempotency & HMAC Security", () => {
  it("verifies valid Meta X-Hub-Signature-256 and rejects tampered payloads", () => {
    const secret = "meta-test-secret-123";
    const body = JSON.stringify({ entry: [] });
    const sig =
      "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

    expect(verifyMetaWebhookSignature(body, sig, secret)).toBe(true);
    expect(verifyMetaWebhookSignature(body + "x", sig, secret)).toBe(false);
    expect(verifyMetaWebhookSignature(body, "sha256=deadbeef", secret)).toBe(false);
  });

  it("verifies valid Razorpay HMAC signature and rejects invalid signatures", () => {
    const secret = "rzp-test-secret-456";
    const body = JSON.stringify({ event: "payment_link.paid" });
    const sig = createHmac("sha256", secret).update(body).digest("hex");

    expect(verifyRazorpayWebhookSignature(body, sig, secret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(body, "bad-sig", secret)).toBe(false);
  });

  it("deduplicates duplicate webhook event_ids", async () => {
    const { prisma } = await import("@/lib/db");
    await prisma.webhookEvent.create({
      data: { provider: "META_WHATSAPP", eventId: "wamid.abc123", eventType: "text", payloadJson: {} },
    });
    await expect(
      prisma.webhookEvent.create({
        data: { provider: "META_WHATSAPP", eventId: "wamid.abc123", eventType: "text", payloadJson: {} },
      })
    ).rejects.toThrow(/Unique constraint/);
  });
});

// ============================================================================
// 3. Deposit Hold Expiry
// ============================================================================
describe("3. Deposit Hold Expiry (10-min Auto Release)", () => {
  it("releases unpaid PENDING_PAYMENT holds so the slot becomes bookable again", async () => {
    const slotStart = fromZonedTime("2027-01-05T11:00:00", "Asia/Kolkata");

    const held = await createAtomicBooking({
      clinicId: mockClinic.id,
      patientId: "pat-1",
      doctorId: mockDoctor.id,
      serviceId: mockService.id,
      slotStart,
      paymentMethod: "UPI_LINK",
    });
    expect(held.status).toBe("PENDING_PAYMENT");
    state.payments.push({ id: "pay-1", appointmentId: held.id, status: "CREATED" });

    // Expire hold after 10 minutes
    const exp = await expirePendingHold({
      clinicId: mockClinic.id,
      appointmentId: held.id,
    });
    expect(exp.expired).toBe(true);
    expect(state.appointments.find((a) => a.id === held.id)?.status).toBe("EXPIRED");
    expect(state.payments[0].status).toBe("EXPIRED");

    // Slot is now bookable again!
    const rebooked = await createAtomicBooking({
      clinicId: mockClinic.id,
      patientId: "pat-2",
      doctorId: mockDoctor.id,
      serviceId: mockService.id,
      slotStart,
      paymentMethod: "PAY_AT_CLINIC",
    });
    expect(rebooked.status).toBe("CONFIRMED");
  });
});

// ============================================================================
// 4. Reschedule Atomicity
// ============================================================================
describe("4. Reschedule Atomicity", () => {
  it("keeps the original slot untouched if the target reschedule slot is already taken", async () => {
    const slotA = fromZonedTime("2027-01-05T10:00:00", "Asia/Kolkata");
    const slotB = fromZonedTime("2027-01-05T11:30:00", "Asia/Kolkata");

    const apptA = await createAtomicBooking({
      clinicId: mockClinic.id,
      patientId: "pat-1",
      doctorId: mockDoctor.id,
      serviceId: mockService.id,
      slotStart: slotA,
      paymentMethod: "PAY_AT_CLINIC",
    });

    // Occupy slotB
    await createAtomicBooking({
      clinicId: mockClinic.id,
      patientId: "pat-2",
      doctorId: mockDoctor.id,
      serviceId: mockService.id,
      slotStart: slotB,
      paymentMethod: "PAY_AT_CLINIC",
    });

    // Attempt to move apptA -> slotB (should fail atomically)
    await expect(
      rescheduleAppointmentAtomic({
        clinicId: mockClinic.id,
        appointmentId: apptA.id,
        newSlotStart: slotB,
      })
    ).rejects.toBeInstanceOf(SlotConflictError);

    // Original slotA must remain untouched
    const reloaded = state.appointments.find((a) => a.id === apptA.id)!;
    expect(reloaded.slotStart.getTime()).toBe(slotA.getTime());
    expect(reloaded.status).toBe("CONFIRMED");
  });

  it("moves appointment to free slot and releases old slot atomically", async () => {
    const slotA = fromZonedTime("2027-01-05T10:00:00", "Asia/Kolkata");
    const slotC = fromZonedTime("2027-01-05T15:00:00", "Asia/Kolkata");

    const apptA = await createAtomicBooking({
      clinicId: mockClinic.id,
      patientId: "pat-1",
      doctorId: mockDoctor.id,
      serviceId: mockService.id,
      slotStart: slotA,
      paymentMethod: "PAY_AT_CLINIC",
    });

    const moved = await rescheduleAppointmentAtomic({
      clinicId: mockClinic.id,
      appointmentId: apptA.id,
      newSlotStart: slotC,
    });
    expect(moved.slotStart.getTime()).toBe(slotC.getTime());

    // Old slotA should now be bookable by someone else
    const replacement = await createAtomicBooking({
      clinicId: mockClinic.id,
      patientId: "pat-3",
      doctorId: mockDoctor.id,
      serviceId: mockService.id,
      slotStart: slotA,
      paymentMethod: "PAY_AT_CLINIC",
    });
    expect(replacement.status).toBe("CONFIRMED");
  });
});

// ============================================================================
// 5. Human Handoff Lock
// ============================================================================
describe("5. Human Handoff Lock", () => {
  it("pauses AI on 'Talk to Reception' and blocks automated replies until resumed", async () => {
    expect(isHandoffTrigger("Talk to reception please")).toBe(true);
    expect(isHandoffTrigger("I need a human")).toBe(true);
    expect(isHandoffTrigger("Hi")).toBe(false);

    const first = await handleInboundWhatsAppMessage({
      clinicId: mockClinic.id,
      waPhone: "919876543210",
      contactName: "Vikram",
      waMessageId: "wamid.h1",
      text: "Talk to reception",
      interactiveId: "btn_talk_reception",
    });
    expect(first.aiPaused).toBe(true);
    expect(first.nextState).toBe("HUMAN_HANDOFF");

    // Subsequent patient message must NOT produce any AI outbound replies
    const followUp = await handleInboundWhatsAppMessage({
      clinicId: mockClinic.id,
      waPhone: "919876543210",
      contactName: "Vikram",
      waMessageId: "wamid.h2",
      text: "Are you open on Sunday?",
    });
    expect(followUp.handled).toBe(false);
    expect(followUp.aiPaused).toBe(true);
    expect(followUp.outbound).toHaveLength(0);
  });
});

// ============================================================================
// 6. Multi-Tenant Isolation & Secret Encryption
// ============================================================================
describe("6. Multi-Tenant Isolation & AES-256-GCM Encryption", () => {
  it("prevents Clinic A admin/receptionist from reading or mutating Clinic B", () => {
    const clinicASession: SessionPayload = {
      userId: "user-a",
      clinicId: "clinic-a",
      role: "CLINIC_ADMIN",
      name: "Admin A",
      exp: Math.floor(Date.now() / 1000) + 3600,
    };

    expect(resolveTenantClinicId(clinicASession, "clinic-a")).toBe("clinic-a");
    expect(() => resolveTenantClinicId(clinicASession, "clinic-b")).toThrow(AuthError);
    expect(() => assertTenantOwnership(clinicASession, "clinic-b")).toThrow(AuthError);
  });

  it("encrypts and decrypts credentials cleanly with AES-256-GCM", () => {
    const key = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const secret = "EAAGm0PX4ZCpsBA-whatsapp-live-token";
    const encrypted = encryptSecret(secret, key);

    expect(encrypted).not.toContain(secret);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptSecret(encrypted, key)).toBe(secret);
  });
});

// ============================================================================
// 7. Timezone (IST) & Holiday / Break / Leave Guardrails
// ============================================================================
describe("7. Timezone (IST), Lunch Breaks, Leaves & Holiday Guardrails", () => {
  const baseSchedule = {
    dayOfWeek: 2,
    startTime: "10:00",
    endTime: "16:00",
    breakStart: "13:00",
    breakEnd: "14:00",
    isActive: true,
  };

  it("respects IST timezone and excludes lunch break slots (1:00 PM - 2:00 PM)", () => {
    const slots = computeFreeSlotsForDay({
      dateIst: "2027-01-05",
      timezone: "Asia/Kolkata",
      serviceDurationMins: 30,
      doctorId: "doc-sara",
      doctorName: "Dr. Sara Malik",
      schedule: baseSchedule,
      holidays: [],
      leaves: [],
      existingBookings: [],
      now: new Date("2027-01-01T00:00:00Z"),
    });

    const labels = slots.map((s) => s.labelIst);
    expect(labels).toContain("10:00 AM");
    expect(labels).toContain("12:30 PM");
    expect(labels).not.toContain("1:00 PM");
    expect(labels).not.toContain("1:30 PM");
    expect(labels).toContain("2:00 PM");
    expect(labels).toContain("3:30 PM");
  });

  it("returns zero slots on clinic holidays (e.g. Republic Day 2027-01-26)", () => {
    const slots = computeFreeSlotsForDay({
      dateIst: "2027-01-26",
      serviceDurationMins: 30,
      doctorId: "doc-sara",
      doctorName: "Dr. Sara Malik",
      schedule: baseSchedule,
      holidays: ["2027-01-26"],
      leaves: [],
      existingBookings: [],
      now: new Date("2027-01-01T00:00:00Z"),
    });
    expect(slots).toHaveLength(0);
  });

  it("excludes slots during full-day doctor leave", () => {
    const slots = computeFreeSlotsForDay({
      dateIst: "2027-01-05",
      serviceDurationMins: 30,
      doctorId: "doc-sara",
      doctorName: "Dr. Sara Malik",
      schedule: baseSchedule,
      holidays: [],
      leaves: [{ leaveDate: new Date("2027-01-05T00:00:00Z"), startTime: null, endTime: null }],
      existingBookings: [],
      now: new Date("2027-01-01T00:00:00Z"),
    });
    expect(slots).toHaveLength(0);
  });
});

// ============================================================================
// 8. 24-Hour Template Enforcement & AI Pain Triage Zod Validation
// ============================================================================
describe("8. 24h Reminder & 6-Month Recall Template Enforcement", () => {
  it("strictly uses WhatsApp template payloads for 24h reminders and 6-month recalls", async () => {
    const slotStart = fromZonedTime("2027-01-05T16:30:00", "Asia/Kolkata");
    const appt = await createAtomicBooking({
      clinicId: mockClinic.id,
      patientId: "pat-1",
      doctorId: mockDoctor.id,
      serviceId: mockService.id,
      slotStart,
      paymentMethod: "PAY_AT_CLINIC",
    });

    const sentPayloads: Array<{ type: string; template?: { name: string } }> = [];
    const sendSpy = vi.fn(async ({ payload }) => {
      sentPayloads.push(payload);
      return { waMessageId: `mock_${sentPayloads.length}`, delivered: true };
    });

    await processSchedulerJob(
      { kind: "REMINDER_24H", clinicId: mockClinic.id, appointmentId: appt.id },
      { sendMessage: sendSpy }
    );
    expect(sentPayloads[0].type).toBe("template");
    expect(sentPayloads[0].template?.name).toBe("appointment_reminder_24h");

    // Mark completed and verify 6-month recall also strictly uses template
    appt.status = "COMPLETED";
    await processSchedulerJob(
      {
        kind: "RECALL_6M",
        clinicId: mockClinic.id,
        appointmentId: appt.id,
        patientId: appt.patientId,
      },
      { sendMessage: sendSpy }
    );
    expect(sentPayloads[1].type).toBe("template");
    expect(sentPayloads[1].template?.name).toBe("dental_recall_6m");

    // Direct helper check
    const direct = buildTemplatePayload("919876543210", "appointment_reminder_24h", ["Aarav"]);
    expect(direct.type).toBe("template");
    expect(direct.text).toBeUndefined();
  });

  it("validates AI pain triage JSON output against Zod schema", async () => {
    const severe = fallbackPainTriage("Yes, severe swelling and throbbing pain in lower left tooth");
    expect(PainTriageSchema.safeParse(severe).success).toBe(true);
    expect(severe.has_pain).toBe(true);
    expect(severe.severity).toBe("severe");
    expect(severe.location?.toLowerCase()).toContain("lower left");

    const none = await extractPainTriage("No pain at all, just routine cleaning");
    expect(none.has_pain).toBe(false);
    expect(none.severity).toBe("none");
  });
});

// ============================================================================
// 9. AI Receptionist Grounded FAQ & Password Hashing
// ============================================================================
describe("9. AI Receptionist & Auth Security", () => {
  const sampleKb = {
    name: "Bright Smile Dental",
    phone: "+91 98201 12233",
    address: "12 MG Road",
    city: "Bengaluru",
    timezone: "Asia/Kolkata",
    workingHoursSummary: "Mon–Fri 9:30 AM – 8:00 PM, Sun Closed",
    services: [
      { name: "Checkup + Cleaning", durationMins: 30, priceInr: 800, depositAmountInr: 200 },
    ],
    doctors: [
      { name: "Dr. Sara Malik", specialization: "General Dentistry", rating: 4.9 },
    ],
  };

  it("answers clinic price and pain questions strictly from clinic knowledge base", () => {
    const priceRes = fallbackReceptionistReply("How much is checkup?", sampleKb);
    expect(ReceptionistIntentSchema.safeParse(priceRes).success).toBe(true);
    expect(priceRes.intent).toBe("check_price");
    expect(priceRes.reply).toContain("₹800");

    const painRes = fallbackReceptionistReply("Severe pain in my lower left tooth", sampleKb);
    expect(painRes.intent).toBe("pain_emergency");
    expect(painRes.reply.toLowerCase()).toContain("lower left");

    const handoffRes = fallbackReceptionistReply("I want to talk to reception", sampleKb);
    expect(handoffRes.intent).toBe("human_handoff");
    expect(handoffRes.suggestedAction).toBe("HANDOFF");
  });

  it("hashes and verifies staff passwords safely with scrypt", () => {
    const hash = hashPassword("StrongDentalPass!2027");
    expect(hash).not.toContain("StrongDentalPass!2027");
    expect(verifyPassword("StrongDentalPass!2027", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
  });
});

// ============================================================================
// 10. 2-Question Express WhatsApp Booking Flow
// ============================================================================
describe("10. 2-Question Express WhatsApp Booking", () => {
  it("books a confirmed pay-at-clinic appointment with pain triage in 2 replies", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-05T03:00:00Z")); // Tue 8:30 AM IST
    try {
      // Step 1: Patient taps Book Appointment -> receives Question 1 of 2
      const q1 = await handleInboundWhatsAppMessage({
        clinicId: mockClinic.id,
        waPhone: "919876543210",
        contactName: "Aarav Mehta",
        waMessageId: "wamid.exp.1",
        text: "Book Appointment",
        interactiveId: "btn_book",
      });
      expect(q1.nextState).toBe("SELECT_SERVICE");
      expect(q1.outbound[0].text?.body).toContain("Question 1 of 2");

      // Step 2: Patient replies with service + pain in one line -> receives Question 2 live slot list
      const q2 = await handleInboundWhatsAppMessage({
        clinicId: mockClinic.id,
        waPhone: "919876543210",
        contactName: "Aarav Mehta",
        waMessageId: "wamid.exp.2",
        text: "1, severe throbbing pain in lower left tooth",
      });
      expect(q2.nextState).toBe("SELECT_SLOT");
      const listAction = q2.outbound[0].interactive?.action as {
        sections: Array<{ rows: Array<{ id: string; title: string; description?: string }> }>;
      };
      expect(listAction.sections[0].rows.length).toBeGreaterThan(0);
      expect(q2.outbound[0].interactive?.body.text).toContain("Question 2 of 2");
      expect(q2.outbound[0].interactive?.body.text).toContain("SEVERE pain");

      const firstSlotId = listAction.sections[0].rows[0].id;
      expect(firstSlotId.startsWith("qslot_")).toBe(true);

      // Step 3: Patient taps 1 slot -> instantly booked & CONFIRMED with PAY_AT_CLINIC
      const booked = await handleInboundWhatsAppMessage({
        clinicId: mockClinic.id,
        waPhone: "919876543210",
        contactName: "Aarav Mehta",
        waMessageId: "wamid.exp.3",
        text: listAction.sections[0].rows[0].title,
        interactiveId: firstSlotId,
      });
      expect(booked.nextState).toBe("CONFIRMED");
      expect(booked.outbound[0].text?.body).toContain("You're booked!");
      expect(booked.outbound[0].text?.body).toContain("Pay at clinic");
      expect(booked.outbound[0].text?.body).toContain("SEVERE");
      expect(state.appointments).toHaveLength(1);
      expect(state.appointments[0].status).toBe("CONFIRMED");
      expect(state.appointments[0].paymentMethod).toBe("PAY_AT_CLINIC");
      expect(state.appointments[0].triageSeverity).toBe("SEVERE");
    } finally {
      vi.useRealTimers();
    }
  });
});

// ============================================================================
// 11. SUPER_ADMIN Role Guard & Tenant Switching
// ============================================================================
describe("11. SUPER_ADMIN Role Guard & Multi-Hospital Access", () => {
  it("allows SUPER_ADMIN to target any clinic while blocking clinic staff from /admin routes", () => {
    const superSession: SessionPayload = {
      userId: "u-ceo",
      clinicId: null,
      role: "SUPER_ADMIN",
      name: "DentaFlow CEO",
    };
    const clinicAdmin: SessionPayload = {
      userId: "u-admin",
      clinicId: "clinic-a",
      role: "CLINIC_ADMIN",
      name: "Clinic Admin",
    };

    expect(() => requireRole(superSession, ["SUPER_ADMIN"])).not.toThrow();
    expect(resolveTenantClinicId(superSession, "clinic-b")).toBe("clinic-b");

    expect(() => requireRole(clinicAdmin, ["SUPER_ADMIN"])).toThrow(AuthError);
    expect(() => resolveTenantClinicId(clinicAdmin, "clinic-b")).toThrow(AuthError);
    expect(resolveTenantClinicId(clinicAdmin, "clinic-a")).toBe("clinic-a");
  });

  it("allows DOCTOR and CLINIC_ADMIN to manage doctors/services while blocking RECEPTIONIST", () => {
    const allowed: Array<"SUPER_ADMIN" | "CLINIC_ADMIN" | "DOCTOR"> = [
      "SUPER_ADMIN",
      "CLINIC_ADMIN",
      "DOCTOR",
    ];
    const doctor: SessionPayload = {
      userId: "u-doc",
      clinicId: "clinic-a",
      role: "DOCTOR",
      name: "Dr. Sara",
    };
    const clinicAdmin: SessionPayload = {
      userId: "u-admin",
      clinicId: "clinic-a",
      role: "CLINIC_ADMIN",
      name: "Clinic Admin",
    };
    const receptionist: SessionPayload = {
      userId: "u-rec",
      clinicId: "clinic-a",
      role: "RECEPTIONIST",
      name: "Front Desk",
    };

    expect(() => requireRole(doctor, allowed)).not.toThrow();
    expect(() => requireRole(clinicAdmin, allowed)).not.toThrow();
    expect(() => requireRole(receptionist, allowed)).toThrow(AuthError);
  });
});
