import type { ConversationState } from "@prisma/client";
import { addDays } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import {
  CLINIC_DEFAULT_TIMEZONE,
  createAtomicBooking,
  getAvailableSlots,
  rescheduleAppointmentAtomic,
  SlotConflictError,
} from "@/lib/booking";
import { prisma } from "@/lib/db";
import { schedule24hReminderJob } from "@/lib/queues";
import { emitClinicEvent } from "@/lib/sse";
import { extractPainTriage, mapSeverityToEnum } from "@/lib/triage";
import {
  buildButtonPayload,
  buildListPayload,
  buildTextPayload,
  type OutboundWaMessage,
} from "@/lib/whatsapp";

export const HANDOFF_KEYWORDS =
  /\b(human|staff|reception|receptionist|call me|real person|agent|front desk|talk to someone)\b/i;

export interface ConversationContext {
  expressMode?: boolean;
  selectedServiceId?: string;
  selectedDoctorId?: string;
  selectedDateIst?: string;
  selectedSlotStartIso?: string;
  pendingAppointmentId?: string;
  rescheduleAppointmentId?: string;
  triage?: {
    has_pain: boolean;
    severity: "none" | "mild" | "severe";
    location: string | null;
    summary: string;
    rawNote: string;
  };
}

export function matchServiceFromFreeText<
  T extends { id: string; name: string; priceInr: number; durationMins: number }
>(text: string, services: T[]): T | null {
  if (services.length === 0) return null;
  const trimmed = text.trim();
  const numMatch = trimmed.match(/^(\d+)\b/);
  if (numMatch) {
    const idx = Number.parseInt(numMatch[1], 10) - 1;
    if (idx >= 0 && idx < services.length) return services[idx];
  }

  const lower = trimmed.toLowerCase();
  const rules: Array<{ pattern: RegExp; serviceName: RegExp }> = [
    { pattern: /\b(whiten|bleach|yellow)\b/, serviceName: /whiten/i },
    { pattern: /\b(fill|cavity|decay)\b/, serviceName: /fill/i },
    { pattern: /\b(brace|align|ortho|clip)\b/, serviceName: /brace/i },
    { pattern: /\b(implant|missing|crown|cap)\b/, serviceName: /implant/i },
    { pattern: /\b(clean|checkup|scaling|polish|consult)\b/, serviceName: /checkup|clean/i },
    { pattern: /\b(root|canal|rct|swelling|severe|toothache|throbbing|pain)\b/, serviceName: /root canal/i },
  ];

  for (const rule of rules) {
    if (rule.pattern.test(lower)) {
      const matched = services.find((s) => rule.serviceName.test(s.name));
      if (matched) return matched;
    }
  }

  for (const s of services) {
    const words = s.name
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length >= 4);
    if (words.some((w) => lower.includes(w))) return s;
  }

  return services[0];
}

export interface HandleMessageInput {
  clinicId: string;
  waPhone: string;
  contactName: string;
  waMessageId: string;
  text: string;
  interactiveId?: string;
  correlationId?: string;
}

export interface HandleMessageResult {
  handled: boolean;
  aiPaused: boolean;
  nextState: ConversationState;
  outbound: OutboundWaMessage[];
}

export function isHandoffTrigger(text: string, interactiveId?: string): boolean {
  if (interactiveId === "btn_talk_reception") return true;
  return HANDOFF_KEYWORDS.test(text);
}

/**
 * Pure, deterministic + AI-triage-assisted WhatsApp state machine.
 * - Immediately halts automated replies if `conversation.aiPaused === true`.
 * - Anytime patient asks for human/staff/reception -> sets `aiPaused = true`, emits SSE alert.
 * - All slot calculations, locking, booking, and rescheduling are deterministic.
 */
export async function handleInboundWhatsAppMessage(
  input: HandleMessageInput
): Promise<HandleMessageResult> {
  const clinic = await prisma.clinic.findUnique({ where: { id: input.clinicId } });
  if (!clinic) throw new Error(`Clinic ${input.clinicId} not found`);

  const tz = clinic.timezone || CLINIC_DEFAULT_TIMEZONE;

  // Upsert patient scoped to clinic
  const patient = await prisma.patient.upsert({
    where: { clinicId_phone: { clinicId: clinic.id, phone: input.waPhone } },
    update: { name: input.contactName !== "Patient" ? input.contactName : undefined },
    create: {
      clinicId: clinic.id,
      phone: input.waPhone,
      name: input.contactName || "Patient",
    },
  });

  // Upsert conversation scoped to clinic
  const conversation = await prisma.conversation.upsert({
    where: { clinicId_waPhone: { clinicId: clinic.id, waPhone: input.waPhone } },
    update: {
      lastMessageAt: new Date(),
      lastMessageText: input.text,
      unreadCount: { increment: 1 },
    },
    create: {
      clinicId: clinic.id,
      patientId: patient.id,
      waPhone: input.waPhone,
      state: "WELCOME",
      contextJson: {},
      lastMessageAt: new Date(),
      lastMessageText: input.text,
      unreadCount: 1,
    },
  });

  // Persist inbound message
  await prisma.message.create({
    data: {
      clinicId: clinic.id,
      conversationId: conversation.id,
      waMessageId: input.waMessageId,
      direction: "INBOUND",
      senderKind: "PATIENT",
      messageType: input.interactiveId ? "INTERACTIVE_BUTTON" : "TEXT",
      body: input.text,
    },
  });

  emitClinicEvent(clinic.id, "message.created", {
    conversationId: conversation.id,
    waPhone: input.waPhone,
    body: input.text,
    senderKind: "PATIENT",
  });

  // 1. Human Handoff Lock: if AI is paused, do NOT send automated replies
  if (conversation.aiPaused) {
    return {
      handled: false,
      aiPaused: true,
      nextState: conversation.state,
      outbound: [],
    };
  }

  // 2. Human Handoff Escape Hatch
  if (isHandoffTrigger(input.text, input.interactiveId)) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        aiPaused: true,
        aiHandled: false,
        pausedReason: "Patient requested human reception",
        state: "HUMAN_HANDOFF",
      },
    });

    emitClinicEvent(clinic.id, "handoff.requested", {
      conversationId: conversation.id,
      patientName: patient.name,
      waPhone: input.waPhone,
      lastMessage: input.text,
    });

    const outbound = [
      buildTextPayload(
        input.waPhone,
        `Of course! Connecting you to our reception team at *${clinic.name}* right away. A staff member will reply shortly.`
      ),
    ];
    return { handled: true, aiPaused: true, nextState: "HUMAN_HANDOFF", outbound };
  }

  const ctx = (conversation.contextJson ?? {}) as ConversationContext;
  const cmd = input.interactiveId ?? input.text.trim();
  const lower = cmd.toLowerCase();
  const outbound: OutboundWaMessage[] = [];
  let nextState: ConversationState = conversation.state;
  const nextCtx: ConversationContext = { ...ctx };

  // Global quick commands: Reminder replies (1 = Confirm, 2 = Reschedule)
  if (lower === "1" || lower === "confirm") {
    const upcoming = await prisma.appointment.findFirst({
      where: {
        clinicId: clinic.id,
        patientId: patient.id,
        status: { in: ["CONFIRMED", "DEPOSIT_PAID"] },
        slotStart: { gt: new Date() },
      },
      orderBy: { slotStart: "asc" },
      include: { doctor: true },
    });
    if (upcoming) {
      const when = formatInTimeZone(upcoming.slotStart, tz, "EEE, d MMM 'at' h:mm a");
      outbound.push(
        buildTextPayload(
          input.waPhone,
          `Confirmed! We'll see you on *${when}* with *${upcoming.doctor.name}* (Booking #${upcoming.bookingCode}).`
        )
      );
      nextState = "CONFIRMED";
      return persistAndReturn();
    }
  }

  if (lower === "2" || lower === "reschedule") {
    const upcoming = await prisma.appointment.findFirst({
      where: {
        clinicId: clinic.id,
        patientId: patient.id,
        status: { in: ["CONFIRMED", "DEPOSIT_PAID"] },
        slotStart: { gt: new Date() },
      },
      orderBy: { slotStart: "asc" },
    });
    if (upcoming) {
      nextCtx.rescheduleAppointmentId = upcoming.id;
      nextCtx.selectedServiceId = upcoming.serviceId;
      nextCtx.selectedDoctorId = upcoming.doctorId;
      nextState = "RESCHEDULE_SELECT_DATE";
      const rows = Array.from({ length: 5 }, (_, i) => {
        const d = addDays(new Date(), i + 1);
        const iso = formatInTimeZone(d, tz, "yyyy-MM-dd");
        return { id: `rdate_${iso}`, title: formatInTimeZone(d, tz, "EEE, d MMM") };
      });
      outbound.push(
        buildListPayload(
          input.waPhone,
          `No problem! Pick a new date to reschedule Booking *#${upcoming.bookingCode}*:`,
          "Choose Date",
          [{ title: "Available Days", rows }]
        )
      );
      return persistAndReturn();
    }
  }

  // Main State Machine Switch
  if (
    cmd === "btn_book" ||
    lower === "book" ||
    lower === "book appointment" ||
    lower === "book now"
  ) {
    const services = await prisma.service.findMany({
      where: { clinicId: clinic.id, isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 8,
    });
    const serviceLines = services
      .map((s, i) => `${i + 1}. *${s.name}* — ₹${s.priceInr}`)
      .join("\n");
    outbound.push(
      buildTextPayload(
        input.waPhone,
        `*Question 1 of 2 — Treatment & Pain*\n\nReply in one short line with what you need and if you have any pain or swelling:\n\n${serviceLines}\n\nExample: _4, severe pain in lower tooth_ or _1, no pain_`
      )
    );
    nextCtx.expressMode = true;
    nextState = "SELECT_SERVICE";
  } else if (cmd === "btn_prices" || lower.includes("price") || lower.includes("timing")) {
    const services = await prisma.service.findMany({
      where: { clinicId: clinic.id, isActive: true },
      orderBy: { sortOrder: "asc" },
    });
    const listText = services
      .map((s) => `• *${s.name}* — ${s.durationMins} min · From ₹${s.priceInr}`)
      .join("\n");
    outbound.push(
      buildButtonPayload(
        input.waPhone,
        `*${clinic.name} — Prices & Timings*\n\n${listText}\n\n📍 ${clinic.address}, ${clinic.city}\n${clinic.googleMapsUrl ?? ""}`.trim(),
        [{ id: "btn_book", title: "Book Now" }, { id: "btn_talk_reception", title: "Talk to Reception" }]
      )
    );
    nextState = "PRICES_TIMINGS";
  } else if (cmd.startsWith("qslot_")) {
    const rawSlot = cmd.slice(6);
    const sepIdx = rawSlot.indexOf("|");
    const doctorId = sepIdx > 0 ? rawSlot.slice(0, sepIdx) : "";
    const slotIso = sepIdx > 0 ? rawSlot.slice(sepIdx + 1) : "";
    const slotStart = new Date(slotIso);

    if (!nextCtx.selectedServiceId || !doctorId || Number.isNaN(slotStart.getTime())) {
      outbound.push(buildTextPayload(input.waPhone, "Your booking session expired. Reply *Hi* to start again."));
      nextState = "WELCOME";
      return persistAndReturn();
    }

    nextCtx.selectedDoctorId = doctorId;
    nextCtx.selectedSlotStartIso = slotStart.toISOString();

    try {
      const appt = await createAtomicBooking({
        clinicId: clinic.id,
        patientId: patient.id,
        doctorId,
        serviceId: nextCtx.selectedServiceId,
        slotStart,
        paymentMethod: "PAY_AT_CLINIC",
        source: "WHATSAPP",
        triage: nextCtx.triage
          ? {
              hasPain: nextCtx.triage.has_pain,
              severity: mapSeverityToEnum(nextCtx.triage.severity),
              location: nextCtx.triage.location,
              summary: nextCtx.triage.summary,
              rawNote: nextCtx.triage.rawNote,
            }
          : undefined,
        correlationId: input.correlationId,
      });

      nextCtx.pendingAppointmentId = appt.id;
      const when = formatInTimeZone(appt.slotStart, tz, "EEE, d MMM 'at' h:mm a");

      await schedule24hReminderJob({
        clinicId: clinic.id,
        appointmentId: appt.id,
        slotStart: appt.slotStart,
        correlationId: input.correlationId,
      }).catch(() => undefined);

      const painLine = nextCtx.triage?.has_pain
        ? `\n• *Pain note:* ${nextCtx.triage.severity.toUpperCase()}${nextCtx.triage.location ? ` (${nextCtx.triage.location})` : ""} — flagged for your dentist`
        : "";

      outbound.push(
        buildTextPayload(
          input.waPhone,
          `You're booked!\n\n• *Booking ID:* #${appt.bookingCode}\n• *Hospital:* ${clinic.name}\n• *Service:* ${appt.service.name}\n• *Doctor:* ${appt.doctor.name}\n• *When:* ${when} (IST)${painLine}\n• *Payment:* Pay at clinic (₹${appt.priceInr} — Cash or UPI at desk)\n• *Address:* ${clinic.address}, ${clinic.city}\n${clinic.googleMapsUrl ?? ""}`.trim()
        )
      );
      nextState = "CONFIRMED";
      delete nextCtx.expressMode;
    } catch (err) {
      if (err instanceof SlotConflictError) {
        const altRows = err.alternativeSlots.map((s) => ({
          id: `qslot_${s.doctorId}|${s.slotStart.toISOString()}`,
          title: `${formatInTimeZone(s.slotStart, tz, "EEE d MMM, h:mm a")}`.slice(0, 24),
          description: s.doctorName.slice(0, 72),
        }));
        if (altRows.length > 0) {
          outbound.push(
            buildListPayload(input.waPhone, err.message, "Pick New Time", [
              { title: "Alternative Slots", rows: altRows },
            ])
          );
          nextState = "SELECT_SLOT";
        } else {
          outbound.push(buildTextPayload(input.waPhone, err.message));
        }
      } else {
        throw err;
      }
    }
  } else if (
    conversation.state === "SELECT_SERVICE" &&
    !cmd.startsWith("svc_") &&
    !cmd.startsWith("doc_") &&
    !cmd.startsWith("date_") &&
    !cmd.startsWith("slot_") &&
    !cmd.startsWith("rdate_") &&
    !cmd.startsWith("rslot_") &&
    cmd !== "pay_clinic" &&
    cmd !== "pay_upi"
  ) {
    const services = await prisma.service.findMany({
      where: { clinicId: clinic.id, isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 10,
    });
    const service = matchServiceFromFreeText(input.text, services);
    if (!service) {
      outbound.push(
        buildTextPayload(
          input.waPhone,
          "No services are currently configured. Please reply *Reception* to speak with our desk."
        )
      );
      return persistAndReturn();
    }

    const triage = await extractPainTriage(input.text, { correlationId: input.correlationId });
    nextCtx.selectedServiceId = service.id;
    nextCtx.triage = { ...triage, rawNote: input.text };

    let doctors = await prisma.doctor.findMany({
      where: {
        clinicId: clinic.id,
        isActive: true,
        OR: [{ serviceIds: { has: service.id } }, { serviceIds: { isEmpty: true } }],
      },
      orderBy: { name: "asc" },
    });
    if (doctors.length === 0) {
      doctors = await prisma.doctor.findMany({
        where: { clinicId: clinic.id, isActive: true },
        orderBy: { name: "asc" },
      });
    }

    const seenKeys = new Set<string>();
    const expressSlots: Array<{
      doctorId: string;
      doctorName: string;
      slotStart: Date;
      dayTitle: string;
    }> = [];

    for (let i = 0; i < 5 && expressSlots.length < 10; i++) {
      const d = addDays(new Date(), i);
      const dateIst = formatInTimeZone(d, tz, "yyyy-MM-dd");
      const daySlots: Array<{ doctorId: string; doctorName: string; slotStart: Date; dayTitle: string }> = [];
      for (const doc of doctors) {
        const free = await getAvailableSlots({
          clinicId: clinic.id,
          doctorId: doc.id,
          serviceId: service.id,
          dateIst,
        });
        for (const s of free) {
          const key = `${s.doctorId}|${s.slotStart.toISOString()}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          const timeStr = formatInTimeZone(s.slotStart, tz, "h:mm a");
          const dayTitle =
            i === 0
              ? `Today, ${timeStr}`
              : `${formatInTimeZone(s.slotStart, tz, "EEE d MMM, h:mm a")}`;
          daySlots.push({
            doctorId: s.doctorId,
            doctorName: s.doctorName,
            slotStart: s.slotStart,
            dayTitle: dayTitle.slice(0, 24),
          });
        }
      }
      daySlots.sort((a, b) => a.slotStart.getTime() - b.slotStart.getTime());
      for (const slot of daySlots) {
        if (expressSlots.length >= 10) break;
        expressSlots.push(slot);
      }
    }

    if (expressSlots.length === 0) {
      outbound.push(
        buildTextPayload(
          input.waPhone,
          "No open slots are available in the next 5 days. Reply *Reception* and our team will fit you in."
        )
      );
      return persistAndReturn();
    }

    const painNote = triage.has_pain
      ? `${triage.severity.toUpperCase()} pain noted for your dentist`
      : "no pain reported";

    outbound.push(
      buildListPayload(
        input.waPhone,
        `Got it — *${service.name}* (${painNote}).\n\n*Question 2 of 2:* Tap your preferred time to confirm instantly (₹${service.priceInr} payable at clinic):`,
        "Pick Time",
        [
          {
            title: "Open Slots (IST)",
            rows: expressSlots.map((s) => ({
              id: `qslot_${s.doctorId}|${s.slotStart.toISOString()}`,
              title: s.dayTitle,
              description: s.doctorName.slice(0, 72),
            })),
          },
        ]
      )
    );
    nextState = "SELECT_SLOT";
  } else if (cmd.startsWith("svc_")) {
    const serviceId = cmd.slice(4);
    nextCtx.selectedServiceId = serviceId;
    const doctors = await prisma.doctor.findMany({
      where: {
        clinicId: clinic.id,
        isActive: true,
        OR: [{ serviceIds: { has: serviceId } }, { serviceIds: { isEmpty: true } }],
      },
      orderBy: { name: "asc" },
    });
    outbound.push(
      buildListPayload(
        input.waPhone,
        "Which dentist would you prefer?",
        "Choose Doctor",
        [
          {
            title: "Dentists",
            rows: [
              { id: "doc_any", title: "Any Available Dentist", description: "Fastest available slot" },
              ...doctors.slice(0, 9).map((d) => ({
                id: `doc_${d.id}`,
                title: d.name.slice(0, 24),
                description: `${d.specialization} · ★ ${d.rating.toFixed(1)}`.slice(0, 72),
              })),
            ],
          },
        ]
      )
    );
    nextState = "SELECT_DOCTOR";
  } else if (cmd.startsWith("doc_")) {
    const chosen = cmd.slice(4);
    nextCtx.selectedDoctorId = chosen;
    const rows = Array.from({ length: 5 }, (_, i) => {
      const d = addDays(new Date(), i);
      const iso = formatInTimeZone(d, tz, "yyyy-MM-dd");
      return {
        id: `date_${iso}`,
        title: i === 0 ? `Today (${formatInTimeZone(d, tz, "d MMM")})` : formatInTimeZone(d, tz, "EEE, d MMM"),
      };
    });
    outbound.push(
      buildListPayload(input.waPhone, "Pick a preferred date:", "Choose Date", [
        { title: "Upcoming Dates (IST)", rows },
      ])
    );
    nextState = "SELECT_DATE";
  } else if (cmd.startsWith("date_") || cmd.startsWith("rdate_")) {
    const isReschedule = cmd.startsWith("rdate_");
    const dateIst = cmd.slice(isReschedule ? 6 : 5);
    nextCtx.selectedDateIst = dateIst;

    if (!nextCtx.selectedServiceId) {
      outbound.push(buildTextPayload(input.waPhone, "Please select a service first by typing *Book*."));
      nextState = "WELCOME";
      return persistAndReturn();
    }

    let doctorId = nextCtx.selectedDoctorId;
    if (!doctorId || doctorId === "any") {
      const firstDoc = await prisma.doctor.findFirst({
        where: { clinicId: clinic.id, isActive: true },
        orderBy: { name: "asc" },
      });
      doctorId = firstDoc?.id;
      nextCtx.selectedDoctorId = doctorId;
    }

    if (!doctorId) {
      outbound.push(buildTextPayload(input.waPhone, "No dentists are currently available. Please talk to reception."));
      return persistAndReturn();
    }

    const freeSlots = await getAvailableSlots({
      clinicId: clinic.id,
      doctorId,
      serviceId: nextCtx.selectedServiceId,
      dateIst,
    });

    if (freeSlots.length === 0) {
      outbound.push(
        buildTextPayload(
          input.waPhone,
          `Sorry, no free slots are available on ${dateIst}. Please choose another date.`
        )
      );
      return persistAndReturn();
    }

    const prefix = isReschedule ? "rslot_" : "slot_";
    outbound.push(
      buildListPayload(
        input.waPhone,
        `Available slots on *${dateIst}* (IST):`,
        "Pick Time",
        [
          {
            title: "Open Slots",
            rows: freeSlots.slice(0, 10).map((s) => ({
              id: `${prefix}${s.slotStart.toISOString()}`,
              title: s.labelIst,
              description: s.doctorName,
            })),
          },
        ]
      )
    );
    nextState = isReschedule ? "RESCHEDULE_SELECT_SLOT" : "SELECT_SLOT";
  } else if (cmd.startsWith("rslot_") && nextCtx.rescheduleAppointmentId) {
    const newSlotStart = new Date(cmd.slice(6));
    try {
      const updated = await rescheduleAppointmentAtomic({
        clinicId: clinic.id,
        appointmentId: nextCtx.rescheduleAppointmentId,
        newSlotStart,
        correlationId: input.correlationId,
      });
      const when = formatInTimeZone(updated.slotStart, tz, "EEE, d MMM 'at' h:mm a");
      outbound.push(
        buildTextPayload(
          input.waPhone,
          `Moved! Your booking *#${updated.bookingCode}* is now scheduled for *${when}* with *${updated.doctor.name}*. Your previous slot has been released.`
        )
      );
      nextState = "CONFIRMED";
      delete nextCtx.rescheduleAppointmentId;
    } catch (err) {
      const msg = err instanceof SlotConflictError ? err.message : "Could not reschedule. Please pick another time.";
      outbound.push(buildTextPayload(input.waPhone, msg));
    }
  } else if (cmd.startsWith("slot_")) {
    nextCtx.selectedSlotStartIso = cmd.slice(5);
    outbound.push(
      buildTextPayload(
        input.waPhone,
        "Got it! One quick question for your dentist:\n\n*Are you experiencing any pain, swelling, or bleeding right now?*"
      )
    );
    nextState = "PAIN_TRIAGE";
  } else if (conversation.state === "PAIN_TRIAGE") {
    const triage = await extractPainTriage(input.text, { correlationId: input.correlationId });
    nextCtx.triage = { ...triage, rawNote: input.text };

    const service = nextCtx.selectedServiceId
      ? await prisma.service.findFirst({ where: { id: nextCtx.selectedServiceId, clinicId: clinic.id } })
      : null;

    const noteLine = triage.has_pain
      ? `Noted for your dentist: *${triage.severity.toUpperCase()} pain*${triage.location ? ` (${triage.location})` : ""}. They'll check it first.`
      : "Noted: no pain or swelling reported.";

    const feeLine = service ? `\nFee payable at clinic: *₹${service.priceInr}* (Cash or UPI at reception).` : "";

    outbound.push(
      buildButtonPayload(
        input.waPhone,
        `${noteLine}${feeLine}\n\nTap below to confirm your appointment:`,
        [
          { id: "pay_clinic", title: "Confirm Booking" },
          { id: "btn_talk_reception", title: "Talk to Reception" },
        ]
      )
    );
    nextState = "PAYMENT_CHOICE";
  } else if (cmd === "pay_clinic" || cmd === "pay_upi") {
    if (!nextCtx.selectedServiceId || !nextCtx.selectedDoctorId || !nextCtx.selectedSlotStartIso) {
      outbound.push(buildTextPayload(input.waPhone, "Your booking session expired. Reply *Hi* to start again."));
      nextState = "WELCOME";
      return persistAndReturn();
    }

    try {
      const appt = await createAtomicBooking({
        clinicId: clinic.id,
        patientId: patient.id,
        doctorId: nextCtx.selectedDoctorId,
        serviceId: nextCtx.selectedServiceId,
        slotStart: new Date(nextCtx.selectedSlotStartIso),
        paymentMethod: "PAY_AT_CLINIC",
        source: "WHATSAPP",
        triage: nextCtx.triage
          ? {
              hasPain: nextCtx.triage.has_pain,
              severity: mapSeverityToEnum(nextCtx.triage.severity),
              location: nextCtx.triage.location,
              summary: nextCtx.triage.summary,
              rawNote: nextCtx.triage.rawNote,
            }
          : undefined,
        correlationId: input.correlationId,
      });

      nextCtx.pendingAppointmentId = appt.id;
      const when = formatInTimeZone(appt.slotStart, tz, "EEE, d MMM 'at' h:mm a");

      await schedule24hReminderJob({
        clinicId: clinic.id,
        appointmentId: appt.id,
        slotStart: appt.slotStart,
        correlationId: input.correlationId,
      }).catch(() => undefined);

      outbound.push(
        buildTextPayload(
          input.waPhone,
          `You're booked!\n\n• *Booking ID:* #${appt.bookingCode}\n• *Service:* ${appt.service.name}\n• *Doctor:* ${appt.doctor.name}\n• *When:* ${when} (IST)\n• *Payment:* Pay at clinic (₹${appt.priceInr} — Cash or UPI at desk)\n• *Address:* ${clinic.address}, ${clinic.city}\n${clinic.googleMapsUrl ?? ""}`.trim()
        )
      );
      nextState = "CONFIRMED";
    } catch (err) {
      if (err instanceof SlotConflictError) {
        const altRows = err.alternativeSlots.map((s) => ({
          id: `slot_${s.slotStart.toISOString()}`,
          title: s.labelIst,
          description: s.doctorName,
        }));
        if (altRows.length > 0) {
          outbound.push(
            buildListPayload(input.waPhone, err.message, "Pick New Time", [
              { title: "Alternative Slots", rows: altRows },
            ])
          );
          nextState = "SELECT_SLOT";
        } else {
          outbound.push(buildTextPayload(input.waPhone, err.message));
        }
      } else {
        throw err;
      }
    }
  } else {
    // Default Welcome Entry (<2s deterministic response)
    outbound.push(
      buildButtonPayload(
        input.waPhone,
        `Welcome to *${clinic.name}* 🦷\nHow can we help you today?`,
        [
          { id: "btn_book", title: "Book Appointment" },
          { id: "btn_prices", title: "Prices & Timings" },
          { id: "btn_talk_reception", title: "Talk to Reception" },
        ]
      )
    );
    nextState = "WELCOME";
  }

  const clinicId = clinic.id;

  return persistAndReturn();

  async function persistAndReturn(): Promise<HandleMessageResult> {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        state: nextState,
        contextJson: nextCtx as object,
      },
    });

    for (const msg of outbound) {
      const bodyText =
        msg.text?.body ?? msg.interactive?.body?.text ?? `[${msg.type}]`;
      await prisma.message.create({
        data: {
          clinicId,
          conversationId: conversation.id,
          direction: "OUTBOUND",
          senderKind: "AI",
          messageType:
            msg.type === "template"
              ? "TEMPLATE"
              : msg.type === "interactive"
              ? msg.interactive?.type === "list"
                ? "INTERACTIVE_LIST"
                : "INTERACTIVE_BUTTON"
              : "TEXT",
          body: bodyText,
          metadataJson: msg as unknown as object,
        },
      });
    }

    return {
      handled: true,
      aiPaused: false,
      nextState,
      outbound,
    };
  }
}
