import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { formatInTimeZone } from "date-fns-tz";
import { CLINIC_DEFAULT_TIMEZONE } from "@/lib/booking";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { buildTemplatePayload, sendWhatsAppMessage } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return false;
  const provided = Buffer.from(auth.slice(7));
  const expected = Buffer.from(secret);
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}

/**
 * Zero-cost HTTP reminder runner so clinics get 24h WhatsApp template reminders
 * and 6-month recalls on a single free web service (pinged every 14–15 min via
 * cron-job.org or GitHub Actions) without paying for a second worker dyno.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized cron request" }, { status: 401 });
  }

  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  let remindersSent = 0;
  let recallsSent = 0;

  try {
    // 1. Send due 24-hour WhatsApp template reminders
    const dueReminders = await prisma.appointment.findMany({
      where: {
        status: { in: ["CONFIRMED", "DEPOSIT_PAID"] },
        reminderSentAt: null,
        slotStart: { gt: now, lte: in24Hours },
      },
      include: { clinic: true, patient: true, doctor: true, service: true },
      take: 50,
    });

    for (const appt of dueReminders) {
      const tz = appt.clinic.timezone || CLINIC_DEFAULT_TIMEZONE;
      const formattedTime = formatInTimeZone(appt.slotStart, tz, "EEE, d MMM 'at' h:mm a");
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

      await sendWhatsAppMessage({
        phoneNumberId: appt.clinic.waPhoneNumberId ?? "",
        encryptedAccessToken: appt.clinic.waAccessTokenEncrypted,
        payload,
      }).catch((err) => {
        logger.error("Cron reminder send failed", {
          clinicId: appt.clinicId,
          bookingCode: appt.bookingCode,
          error: err instanceof Error ? err.message : String(err),
        });
      });

      await prisma.appointment.update({
        where: { id: appt.id },
        data: { reminderSentAt: new Date() },
      });
      remindersSent += 1;
    }

    // 2. Send due 6-month recall WhatsApp templates
    const dueRecalls = await prisma.appointment.findMany({
      where: {
        status: "COMPLETED",
        recallScheduledFor: { lte: now },
      },
      include: { clinic: true, patient: true, service: true },
      take: 50,
    });

    for (const appt of dueRecalls) {
      const payload = buildTemplatePayload(
        appt.patient.phone,
        appt.clinic.recallTemplateName,
        [appt.patient.name, appt.clinic.name, appt.service.name]
      );

      await sendWhatsAppMessage({
        phoneNumberId: appt.clinic.waPhoneNumberId ?? "",
        encryptedAccessToken: appt.clinic.waAccessTokenEncrypted,
        payload,
      }).catch((err) => {
        logger.error("Cron recall send failed", {
          clinicId: appt.clinicId,
          bookingCode: appt.bookingCode,
          error: err instanceof Error ? err.message : String(err),
        });
      });

      await prisma.appointment.update({
        where: { id: appt.id },
        data: { recallScheduledFor: null },
      });
      recallsSent += 1;
    }

    return NextResponse.json({
      ok: true,
      remindersSent,
      recallsSent,
      timestamp: now.toISOString(),
    });
  } catch (err) {
    logger.error("Cron reminder job failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "Reminder run failed" }, { status: 500 });
  }
}
