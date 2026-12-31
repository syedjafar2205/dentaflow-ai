import { Prisma, type AppointmentStatus, type PaymentMethod, type TriageSeverity } from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/db";
import { emitClinicEvent } from "@/lib/sse";
import { logger } from "@/lib/logger";

export const CLINIC_DEFAULT_TIMEZONE = "Asia/Kolkata";
export const HOLD_DURATION_MINUTES = 10;

export const ACTIVE_SLOT_STATUSES: AppointmentStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "DEPOSIT_PAID",
  "IN_CHAIR",
];

export interface FreeSlot {
  slotStart: Date;
  slotEnd: Date;
  dateIst: string; // "2027-01-05"
  labelIst: string; // "10:30 AM"
  doctorId: string;
  doctorName: string;
}

export interface SlotGenerationSchedule {
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startTime: string; // "09:30"
  endTime: string; // "19:30"
  breakStart: string | null;
  breakEnd: string | null;
  isActive: boolean;
}

export interface SlotGenerationLeave {
  leaveDate: Date; // YYYY-MM-DD date
  startTime: string | null;
  endTime: string | null;
}

export interface ExistingBookingWindow {
  slotStart: Date;
  slotEnd: Date;
  status: AppointmentStatus;
}

export interface ComputeFreeSlotsParams {
  dateIst: string; // "YYYY-MM-DD" in clinic timezone
  timezone?: string;
  serviceDurationMins: number;
  slotBufferMins?: number;
  stepMins?: number;
  doctorId: string;
  doctorName: string;
  schedule: SlotGenerationSchedule | null;
  holidays: string[]; // ["YYYY-MM-DD"]
  leaves: SlotGenerationLeave[];
  existingBookings: ExistingBookingWindow[];
  now?: Date;
}

function parseHmToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToHm(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Pure, deterministic slot generator operating strictly in IST (`Asia/Kolkata`).
 * Excludes:
 *  - Clinic holidays
 *  - Inactive schedule days
 *  - Full-day and partial-day doctor leaves
 *  - Lunch / break windows
 *  - Past slots (compared against `now`)
 *  - Any overlap with active bookings (`PENDING_PAYMENT`, `CONFIRMED`, `DEPOSIT_PAID`, `IN_CHAIR`)
 */
export function computeFreeSlotsForDay(params: ComputeFreeSlotsParams): FreeSlot[] {
  const tz = params.timezone ?? CLINIC_DEFAULT_TIMEZONE;
  const now = params.now ?? new Date();
  const duration = params.serviceDurationMins;
  const buffer = params.slotBufferMins ?? 0;
  const step = params.stepMins ?? 30;

  if (!params.schedule || !params.schedule.isActive) return [];
  if (params.holidays.includes(params.dateIst)) return [];

  // Check full-day or partial-day leaves matching dateIst
  const dayLeaves = params.leaves.filter(
    (l) => formatInTimeZone(l.leaveDate, "UTC", "yyyy-MM-dd") === params.dateIst
  );
  if (dayLeaves.some((l) => !l.startTime || !l.endTime)) {
    return []; // Full-day leave blocks entire day
  }

  const leaveRanges = dayLeaves.map((l) => ({
    start: parseHmToMinutes(l.startTime!),
    end: parseHmToMinutes(l.endTime!),
  }));

  const workStart = parseHmToMinutes(params.schedule.startTime);
  const workEnd = parseHmToMinutes(params.schedule.endTime);
  const breakRange =
    params.schedule.breakStart && params.schedule.breakEnd
      ? {
          start: parseHmToMinutes(params.schedule.breakStart),
          end: parseHmToMinutes(params.schedule.breakEnd),
        }
      : null;

  const activeBookings = params.existingBookings.filter((b) =>
    ACTIVE_SLOT_STATUSES.includes(b.status)
  );

  const slots: FreeSlot[] = [];

  for (let startMin = workStart; startMin + duration <= workEnd; startMin += step) {
    const endMin = startMin + duration;

    // Exclude lunch/break window
    if (breakRange && overlaps(startMin, endMin, breakRange.start, breakRange.end)) {
      continue;
    }

    // Exclude partial-day leave window
    if (leaveRanges.some((r) => overlaps(startMin, endMin, r.start, r.end))) {
      continue;
    }

    const startHm = minutesToHm(startMin);
    const endHm = minutesToHm(endMin);

    const slotStartUtc = fromZonedTime(`${params.dateIst}T${startHm}:00`, tz);
    const slotEndUtc = fromZonedTime(`${params.dateIst}T${endHm}:00`, tz);

    // Exclude past slots
    if (slotStartUtc.getTime() <= now.getTime()) {
      continue;
    }

    // Exclude conflicts with active bookings (including optional doctor buffer)
    const bufferedStartMs = slotStartUtc.getTime() - buffer * 60_000;
    const bufferedEndMs = slotEndUtc.getTime() + buffer * 60_000;
    const hasConflict = activeBookings.some((b) => {
      const bStart = b.slotStart.getTime();
      const bEnd = b.slotEnd.getTime();
      return overlaps(bufferedStartMs, bufferedEndMs, bStart, bEnd);
    });

    if (hasConflict) continue;

    slots.push({
      slotStart: slotStartUtc,
      slotEnd: slotEndUtc,
      dateIst: params.dateIst,
      labelIst: formatInTimeZone(slotStartUtc, tz, "h:mm a"),
      doctorId: params.doctorId,
      doctorName: params.doctorName,
    });
  }

  return slots;
}

export class SlotConflictError extends Error {
  status = 409;
  alternativeSlots: FreeSlot[];
  constructor(message: string, alternativeSlots: FreeSlot[] = []) {
    super(message);
    this.name = "SlotConflictError";
    this.alternativeSlots = alternativeSlots;
  }
}

export class NotFoundError extends Error {
  status = 404;
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

function getDayOfWeekInTz(dateIst: string, tz: string): number {
  const noonUtc = fromZonedTime(`${dateIst}T12:00:00`, tz);
  // ISO weekday: 1=Mon ... 7=Sun -> convert to 0=Sun ... 6=Sat
  const isoDay = Number(formatInTimeZone(noonUtc, tz, "i"));
  return isoDay % 7;
}

/**
 * Fetches live free slots from PostgreSQL for a clinic + doctor + service + IST date.
 */
export async function getAvailableSlots(params: {
  clinicId: string;
  doctorId: string;
  serviceId: string;
  dateIst: string;
  now?: Date;
}): Promise<FreeSlot[]> {
  const [clinic, doctor, service] = await Promise.all([
    prisma.clinic.findFirst({ where: { id: params.clinicId, isActive: true } }),
    prisma.doctor.findFirst({
      where: { id: params.doctorId, clinicId: params.clinicId, isActive: true },
      include: { schedules: true, leaves: true },
    }),
    prisma.service.findFirst({
      where: { id: params.serviceId, clinicId: params.clinicId, isActive: true },
    }),
  ]);

  if (!clinic) throw new NotFoundError("Clinic not found");
  if (!doctor) throw new NotFoundError("Doctor not found");
  if (!service) throw new NotFoundError("Service not found");

  const tz = clinic.timezone || CLINIC_DEFAULT_TIMEZONE;
  const dayOfWeek = getDayOfWeekInTz(params.dateIst, tz);
  const schedule = doctor.schedules.find((s) => s.dayOfWeek === dayOfWeek) ?? null;
  const holidays = Array.isArray(clinic.holidaysJson) ? (clinic.holidaysJson as string[]) : [];

  const dayStartUtc = fromZonedTime(`${params.dateIst}T00:00:00`, tz);
  const dayEndUtc = fromZonedTime(`${params.dateIst}T23:59:59`, tz);

  const existingBookings = await prisma.appointment.findMany({
    where: {
      clinicId: params.clinicId,
      doctorId: params.doctorId,
      status: { in: ACTIVE_SLOT_STATUSES },
      slotStart: { lt: dayEndUtc },
      slotEnd: { gt: dayStartUtc },
    },
    select: { slotStart: true, slotEnd: true, status: true },
  });

  return computeFreeSlotsForDay({
    dateIst: params.dateIst,
    timezone: tz,
    serviceDurationMins: service.durationMins,
    slotBufferMins: doctor.slotBufferMins,
    doctorId: doctor.id,
    doctorName: doctor.name,
    schedule,
    holidays,
    leaves: doctor.leaves,
    existingBookings,
    now: params.now,
  });
}

export interface CreateAtomicBookingInput {
  clinicId: string;
  patientId: string;
  doctorId: string;
  serviceId: string;
  slotStart: Date;
  paymentMethod: PaymentMethod;
  source?: "WHATSAPP" | "WALK_IN" | "DASHBOARD";
  triage?: {
    hasPain: boolean;
    severity: TriageSeverity;
    location: string | null;
    summary: string | null;
    rawNote: string | null;
  };
  correlationId?: string;
}

function isUniqueConstraintError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("appointments_active_doctor_slot_uidx") || msg.includes("P2002");
}

/**
 * Atomically locks a slot inside a PostgreSQL transaction.
 * Prices and deposits are read strictly from the DB `services` row (never client-supplied).
 * Protected against race conditions by the partial unique index
 * `appointments_active_doctor_slot_uidx`.
 */
export async function createAtomicBooking(input: CreateAtomicBookingInput) {
  const service = await prisma.service.findFirst({
    where: { id: input.serviceId, clinicId: input.clinicId, isActive: true },
  });
  if (!service) throw new NotFoundError("Service not found in clinic");

  const doctor = await prisma.doctor.findFirst({
    where: { id: input.doctorId, clinicId: input.clinicId, isActive: true },
  });
  if (!doctor) throw new NotFoundError("Doctor not found in clinic");

  const slotEnd = new Date(input.slotStart.getTime() + service.durationMins * 60_000);
  const needsHold = input.paymentMethod === "UPI_LINK" && service.depositAmountInr > 0;
  const status: AppointmentStatus = needsHold ? "PENDING_PAYMENT" : "CONFIRMED";
  const holdExpiresAt = needsHold
    ? new Date(Date.now() + HOLD_DURATION_MINUTES * 60_000)
    : null;

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      // Double-check overlapping window inside transaction
      const overlapping = await tx.appointment.findFirst({
        where: {
          clinicId: input.clinicId,
          doctorId: input.doctorId,
          status: { in: ACTIVE_SLOT_STATUSES },
          slotStart: { lt: slotEnd },
          slotEnd: { gt: input.slotStart },
        },
        select: { id: true },
      });
      if (overlapping) {
        throw new SlotConflictError("Selected slot is already occupied");
      }

      // Atomic booking code counter increment scoped to clinic
      const updatedClinic = await tx.clinic.update({
        where: { id: input.clinicId },
        data: { bookingCounter: { increment: 1 } },
        select: { bookingCounter: true },
      });
      const bookingCode = `DN-${updatedClinic.bookingCounter}`;

      return tx.appointment.create({
        data: {
          clinicId: input.clinicId,
          bookingCode,
          patientId: input.patientId,
          doctorId: input.doctorId,
          serviceId: input.serviceId,
          slotStart: input.slotStart,
          slotEnd,
          status,
          priceInr: service.priceInr,
          depositAmountInr: service.depositAmountInr,
          holdExpiresAt,
          paymentMethod: input.paymentMethod,
          source: input.source ?? "WHATSAPP",
          triageHasPain: input.triage?.hasPain ?? false,
          triageSeverity: input.triage?.severity ?? "NONE",
          triageLocation: input.triage?.location ?? null,
          triageSummary: input.triage?.summary ?? null,
          triageRawNote: input.triage?.rawNote ?? null,
        },
        include: {
          patient: true,
          doctor: true,
          service: true,
        },
      });
    });

    emitClinicEvent(input.clinicId, "appointment.created", {
      appointmentId: appointment.id,
      bookingCode: appointment.bookingCode,
      doctorId: appointment.doctorId,
      doctorName: appointment.doctor.name,
      patientName: appointment.patient.name,
      serviceName: appointment.service.name,
      status: appointment.status,
      slotStart: appointment.slotStart.toISOString(),
      triageSeverity: appointment.triageSeverity,
      triageLocation: appointment.triageLocation,
    });

    logger.info("Appointment booked atomically", {
      correlationId: input.correlationId,
      clinicId: input.clinicId,
      bookingCode: appointment.bookingCode,
      status: appointment.status,
    });

    return appointment;
  } catch (err) {
    if (err instanceof SlotConflictError || isUniqueConstraintError(err)) {
      const dateIst = formatInTimeZone(input.slotStart, CLINIC_DEFAULT_TIMEZONE, "yyyy-MM-dd");
      const alternatives = await getAvailableSlots({
        clinicId: input.clinicId,
        doctorId: input.doctorId,
        serviceId: input.serviceId,
        dateIst,
      }).catch(() => []);
      throw new SlotConflictError(
        "That slot was just booked by another patient. Please pick an alternative time.",
        alternatives.slice(0, 5)
      );
    }
    throw err;
  }
}

/**
 * Atomically reschedules an existing appointment inside a single Prisma $transaction:
 * releases the old slot and locks the new slot. If the new slot is occupied,
 * the transaction rolls back and the old slot remains untouched.
 */
export async function rescheduleAppointmentAtomic(params: {
  clinicId: string;
  appointmentId: string;
  newSlotStart: Date;
  newDoctorId?: string;
  correlationId?: string;
}) {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.appointment.findFirst({
        where: { id: params.appointmentId, clinicId: params.clinicId },
        include: { service: true },
      });
      if (!existing) throw new NotFoundError("Appointment not found");

      const targetDoctorId = params.newDoctorId ?? existing.doctorId;
      const newSlotEnd = new Date(
        params.newSlotStart.getTime() + existing.service.durationMins * 60_000
      );

      const conflict = await tx.appointment.findFirst({
        where: {
          clinicId: params.clinicId,
          doctorId: targetDoctorId,
          id: { not: existing.id },
          status: { in: ACTIVE_SLOT_STATUSES },
          slotStart: { lt: newSlotEnd },
          slotEnd: { gt: params.newSlotStart },
        },
        select: { id: true },
      });

      if (conflict) {
        throw new SlotConflictError(
          "The requested reschedule slot is already taken. Your original appointment is unchanged."
        );
      }

      return tx.appointment.update({
        where: { id: existing.id },
        data: {
          doctorId: targetDoctorId,
          slotStart: params.newSlotStart,
          slotEnd: newSlotEnd,
          reminderSentAt: null,
        },
        include: { patient: true, doctor: true, service: true },
      });
    });

    emitClinicEvent(params.clinicId, "appointment.updated", {
      appointmentId: updated.id,
      bookingCode: updated.bookingCode,
      status: updated.status,
      slotStart: updated.slotStart.toISOString(),
    });

    return updated;
  } catch (err) {
    if (err instanceof SlotConflictError || isUniqueConstraintError(err)) {
      throw err instanceof SlotConflictError
        ? err
        : new SlotConflictError(
            "The requested reschedule slot was just taken. Your original appointment is unchanged."
          );
    }
    throw err;
  }
}

/**
 * Releases an unpaid PENDING_PAYMENT hold if it has not been paid before expiry.
 */
export async function expirePendingHold(params: {
  clinicId: string;
  appointmentId: string;
  correlationId?: string;
}): Promise<{ expired: boolean; reason?: string }> {
  const appt = await prisma.appointment.findFirst({
    where: { id: params.appointmentId, clinicId: params.clinicId },
  });
  if (!appt) return { expired: false, reason: "not_found" };
  if (appt.status !== "PENDING_PAYMENT") {
    return { expired: false, reason: `status_is_${appt.status}` };
  }

  await prisma.$transaction([
    prisma.appointment.update({
      where: { id: appt.id },
      data: { status: "EXPIRED", cancelReason: "Deposit payment hold expired after 10 minutes" },
    }),
    prisma.payment.updateMany({
      where: { appointmentId: appt.id, status: "CREATED" },
      data: { status: "EXPIRED" },
    }),
  ]);

  emitClinicEvent(params.clinicId, "appointment.updated", {
    appointmentId: appt.id,
    bookingCode: appt.bookingCode,
    status: "EXPIRED",
  });

  logger.info("Expired unpaid deposit hold and released slot", {
    correlationId: params.correlationId,
    clinicId: params.clinicId,
    appointmentId: appt.id,
    bookingCode: appt.bookingCode,
  });

  return { expired: true };
}
