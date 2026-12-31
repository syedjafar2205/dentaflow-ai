import { Worker, type Job } from "bullmq";
import { formatInTimeZone } from "date-fns-tz";
import { expirePendingHold, CLINIC_DEFAULT_TIMEZONE } from "@/lib/booking";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { QUEUE_NAME, type SchedulerJobData } from "@/lib/queues";
import { createRedisClient } from "@/lib/redis";
import { buildTemplatePayload, sendWhatsAppMessage, type OutboundWaMessage } from "@/lib/whatsapp";

export interface JobProcessorDeps {
  sendMessage?: (opts: {
    phoneNumberId: string;
    encryptedAccessToken: string | null;
    payload: OutboundWaMessage;
    correlationId?: string;
  }) => Promise<{ waMessageId: string; delivered: boolean }>;
}

/**
 * Pure job handler exported for deterministic Vitest testing.
 * Strictly enforces WhatsApp TEMPLATE payloads for 24-hour reminders and 6-month recalls.
 */
export async function processSchedulerJob(
  data: SchedulerJobData,
  deps: JobProcessorDeps = {}
): Promise<Record<string, unknown>> {
  const send = deps.sendMessage ?? sendWhatsAppMessage;

  if (data.kind === "EXPIRE_HOLD") {
    return expirePendingHold({
      clinicId: data.clinicId,
      appointmentId: data.appointmentId,
      correlationId: data.correlationId,
    });
  }

  if (data.kind === "REMINDER_24H") {
    const appt = await prisma.appointment.findFirst({
      where: {
        id: data.appointmentId,
        clinicId: data.clinicId,
        status: { in: ["CONFIRMED", "DEPOSIT_PAID"] },
      },
      include: { clinic: true, patient: true, doctor: true, service: true },
    });

    if (!appt || appt.reminderSentAt) {
      return { skipped: true, reason: appt ? "already_sent" : "not_active" };
    }

    const tz = appt.clinic.timezone || CLINIC_DEFAULT_TIMEZONE;
    const formattedTime = formatInTimeZone(appt.slotStart, tz, "EEE, d MMM 'at' h:mm a");

    // STRICTLY WhatsApp Template message (never free-form text)
    const payload = buildTemplatePayload(
      appt.patient.phone,
      appt.clinic.reminderTemplateName,
      [
        appt.patient.name,
        appt.service.name,
        appt.doctor.name,
        formattedTime,
        "Reply 1 to Confirm, Reply 2 to Reschedule",
      ]
    );

    const res = await send({
      phoneNumberId: appt.clinic.waPhoneNumberId ?? "",
      encryptedAccessToken: appt.clinic.waAccessTokenEncrypted,
      payload,
      correlationId: data.correlationId,
    });

    await prisma.appointment.update({
      where: { id: appt.id },
      data: { reminderSentAt: new Date() },
    });

    logger.info("Sent 24h WhatsApp template reminder", {
      correlationId: data.correlationId,
      clinicId: appt.clinicId,
      bookingCode: appt.bookingCode,
      payloadType: payload.type,
    });

    return { sent: true, payloadType: payload.type, waMessageId: res.waMessageId };
  }

  if (data.kind === "RECALL_6M") {
    const appt = await prisma.appointment.findFirst({
      where: {
        id: data.appointmentId,
        clinicId: data.clinicId,
        status: "COMPLETED",
      },
      include: { clinic: true, patient: true, service: true },
    });

    if (!appt) return { skipped: true, reason: "appointment_not_completed" };

    // STRICTLY WhatsApp Template message (never free-form text)
    const payload = buildTemplatePayload(
      appt.patient.phone,
      appt.clinic.recallTemplateName,
      [appt.patient.name, appt.clinic.name, appt.service.name]
    );

    const res = await send({
      phoneNumberId: appt.clinic.waPhoneNumberId ?? "",
      encryptedAccessToken: appt.clinic.waAccessTokenEncrypted,
      payload,
      correlationId: data.correlationId,
    });

    logger.info("Sent 6-month WhatsApp recall template", {
      correlationId: data.correlationId,
      clinicId: appt.clinicId,
      patientId: appt.patientId,
      payloadType: payload.type,
    });

    return { sent: true, payloadType: payload.type, waMessageId: res.waMessageId };
  }

  return { skipped: true, reason: "unknown_job_kind" };
}

export function startSchedulerWorker(): Worker<SchedulerJobData> {
  const worker = new Worker<SchedulerJobData>(
    QUEUE_NAME,
    async (job: Job<SchedulerJobData>) => {
      logger.info("Processing scheduled job", {
        jobId: job.id,
        kind: job.data.kind,
        clinicId: job.data.clinicId,
        correlationId: job.data.correlationId,
      });
      return processSchedulerJob(job.data);
    },
    {
      connection: createRedisClient(),
      concurrency: 10,
    }
  );

  worker.on("failed", (job, err) => {
    logger.error("Scheduler job failed", {
      jobId: job?.id,
      kind: job?.data?.kind,
      clinicId: job?.data?.clinicId,
      error: err.message,
    });
  });

  return worker;
}

if (require.main === module) {
  logger.info("Starting DentaFlow AI BullMQ scheduler worker");
  startSchedulerWorker();
}
