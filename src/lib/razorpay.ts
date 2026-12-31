import { decryptSecret, verifyHmacSha256 } from "@/lib/crypto";
import { logger } from "@/lib/logger";

export interface CreatePaymentLinkInput {
  clinicId: string;
  appointmentId: string;
  bookingCode: string;
  amountInr: number;
  patientName: string;
  patientPhone: string;
  description: string;
  expiresAt: Date;
  razorpayKeyId: string | null;
  razorpayKeySecretEncrypted: string | null;
  correlationId?: string;
}

export interface PaymentLinkResult {
  paymentLinkId: string;
  shortUrl: string;
  expiresAt: Date;
  isMock: boolean;
}

/**
 * Verifies Razorpay HMAC-SHA256 webhook signature (`X-Razorpay-Signature`).
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null,
  webhookSecret: string
): boolean {
  return verifyHmacSha256(rawBody, signatureHeader, webhookSecret);
}

/**
 * Creates a UPI-first Razorpay Payment Link expiring at `expiresAt` (10 min slot hold).
 */
export async function createRazorpayPaymentLink(
  input: CreatePaymentLinkInput
): Promise<PaymentLinkResult> {
  if (!input.razorpayKeyId || !input.razorpayKeySecretEncrypted) {
    logger.warn("Using sandbox mock Razorpay link: clinic keys not configured", {
      correlationId: input.correlationId,
      clinicId: input.clinicId,
      bookingCode: input.bookingCode,
    });
    const mockId = `plink_mock_${input.bookingCode}_${Date.now()}`;
    return {
      paymentLinkId: mockId,
      shortUrl: `https://rzp.io/i/${input.bookingCode.toLowerCase()}`,
      expiresAt: input.expiresAt,
      isMock: true,
    };
  }

  const keySecret = decryptSecret(input.razorpayKeySecretEncrypted);
  const auth = Buffer.from(`${input.razorpayKeyId}:${keySecret}`).toString("base64");

  const payload = {
    amount: Math.round(input.amountInr * 100), // paise
    currency: "INR",
    accept_partial: false,
    description: input.description,
    expire_by: Math.floor(input.expiresAt.getTime() / 1000),
    reference_id: `${input.clinicId}:${input.appointmentId}`,
    customer: {
      name: input.patientName,
      contact: input.patientPhone.startsWith("+") ? input.patientPhone : `+${input.patientPhone}`,
    },
    notify: { sms: false, email: false },
    reminder_enable: false,
    notes: {
      clinic_id: input.clinicId,
      appointment_id: input.appointmentId,
      booking_code: input.bookingCode,
    },
    options: {
      checkout: {
        method: { upi: 1, card: 1, netbanking: 0, wallet: 0 },
      },
    },
  };

  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    logger.error("Razorpay payment link creation failed", {
      correlationId: input.correlationId,
      status: res.status,
      errText,
    });
    throw new Error(`Razorpay API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id: string; short_url: string };
  return {
    paymentLinkId: data.id,
    shortUrl: data.short_url,
    expiresAt: input.expiresAt,
    isMock: false,
  };
}
