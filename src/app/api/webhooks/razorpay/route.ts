import { NextRequest, NextResponse } from "next/server";
import { formatInTimeZone } from "date-fns-tz";
import { CLINIC_DEFAULT_TIMEZONE } from "@/lib/booking";
import { prisma } from "@/lib/db";
import { createCorrelationId, logger } from "@/lib/logger";
import { schedule24hReminderJob } from "@/lib/queues";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { emitClinicEvent } from "@/lib/sse";
import { buildTextPayload, sendWhatsAppMessage } from "@/lib/whatsapp";

export const runtime = "nodejs";

/**
 * Razorpay Webhook Handler (POST)
 * - Verifies `X-Razorpay-Signature` HMAC using RAZORPAY_WEBHOOK_SECRET
 * - Deduplicates via `webhook_events` (`provider = "RAZORPAY"`)
 * - Atomically marks Payment PAID and Appointment DEPOSIT_PAID
 * - Schedules 24h WhatsApp template reminder & sends confirmation message
 */
export async function POST(req: NextRequest) {
  const correlationId = req.headers.get("x-correlation-id") ?? createCorrelationId();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const rl = await checkRateLimit(`rzp_webhook:${ip}`, 100, 60);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

  if (!verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
    logger.warn("Rejected Razorpay webhook: invalid HMAC signature", { correlationId, ip });
    return NextResponse.json({ error: "Invalid Razorpay signature" }, { status: 401 });
  }

  let body: {
    event?: string;
    payload?: {
      payment_link?: { entity?: { id?: string; notes?: Record<string, string> } };
      payment?: { entity?: { id?: string; amount?: number } };
    };
  };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const eventType = body.event ?? "unknown";
  const paymentLinkId = body.payload?.payment_link?.entity?.id;
  const razorpayPaymentId = body.payload?.payment?.entity?.id;
  const eventId = `${eventType}:${razorpayPaymentId ?? paymentLinkId ?? correlationId}`;

  // Idempotency guard
  try {
    await prisma.webhookEvent.create({
      data: {
        provider: "RAZORPAY",
        eventId,
        eventType,
        payloadJson: body as object,
      },
    });
  } catch {
    logger.info("Ignored duplicate Razorpay webhook event", { correlationId, eventId });
    return NextResponse.json({ ok: true, duplicate: true, correlationId });
  }

  if (eventType !== "payment_link.paid" || !paymentLinkId) {
    return NextResponse.json({ ok: true, ignored: true, eventType, correlationId });
  }

  const payment = await prisma.payment.findUnique({
    where: { razorpayPaymentLinkId: paymentLinkId },
    include: {
      appointment: {
        include: { clinic: true, patient: true, doctor: true, service: true },
      },
    },
  });

  if (!payment) {
    logger.warn("Razorpay payment link not found in database", { correlationId, paymentLinkId });
    return NextResponse.json({ ok: true, matched: false, correlationId });
  }

  await prisma.webhookEvent.updateMany({
    where: { provider: "RAZORPAY", eventId },
    data: { clinicId: payment.clinicId },
  });

  // Skip if already paid (belt-and-suspenders idempotency)
  if (payment.status === "PAID") {
    return NextResponse.json({ ok: true, alreadyPaid: true, correlationId });
  }

  const paidAt = new Date();
  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        razorpayPaymentId: razorpayPaymentId ?? undefined,
        paidAt,
        rawPayload: body as object,
      },
    }),
    prisma.appointment.update({
      where: { id: payment.appointmentId },
      data: {
        status: "DEPOSIT_PAID",
        holdExpiresAt: null,
      },
    }),
  ]);

  const appt = payment.appointment;
  const clinic = appt.clinic;
  const tz = clinic.timezone || CLINIC_DEFAULT_TIMEZONE;
  const when = formatInTimeZone(appt.slotStart, tz, "EEE, d MMM 'at' h:mm a");

  // Schedule 24h template reminder
  await schedule24hReminderJob({
    clinicId: clinic.id,
    appointmentId: appt.id,
    slotStart: appt.slotStart,
    correlationId,
  }).catch(() => undefined);

  // Send WhatsApp confirmation
  await sendWhatsAppMessage({
    phoneNumberId: clinic.waPhoneNumberId ?? "",
    encryptedAccessToken: clinic.waAccessTokenEncrypted,
    payload: buildTextPayload(
      appt.patient.phone,
      `Deposit received! You're booked 🎉\n\n• *Booking ID:* #${appt.bookingCode}\n• *Service:* ${appt.service.name}\n• *Doctor:* ${appt.doctor.name}\n• *When:* ${when} (IST)\n• *Deposit Paid:* ₹${payment.amountInr}\n• *Balance at Clinic:* ₹${Math.max(0, appt.priceInr - payment.amountInr)}\n• *Address:* ${clinic.address}, ${clinic.city}\n${clinic.googleMapsUrl ?? ""}`.trim()
    ),
    correlationId,
  });

  emitClinicEvent(clinic.id, "appointment.updated", {
    appointmentId: appt.id,
    bookingCode: appt.bookingCode,
    status: "DEPOSIT_PAID",
    depositPaidInr: payment.amountInr,
  });

  logger.info("Processed Razorpay deposit payment", {
    correlationId,
    clinicId: clinic.id,
    bookingCode: appt.bookingCode,
    amountInr: payment.amountInr,
  });

  return NextResponse.json({ ok: true, bookingCode: appt.bookingCode, correlationId });
}
