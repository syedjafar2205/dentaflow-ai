import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createCorrelationId, logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleInboundWhatsAppMessage } from "@/lib/state-machine";
import {
  parseMetaWebhookPayload,
  sendWhatsAppMessage,
  verifyMetaWebhookSignature,
} from "@/lib/whatsapp";

export const runtime = "nodejs";

/**
 * Meta WhatsApp Cloud API Webhook Verification (GET)
 */
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const verifyToken = process.env.META_VERIFY_TOKEN;

  if (mode === "subscribe" && token && token === verifyToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

/**
 * Meta WhatsApp Cloud API Inbound Webhook (POST)
 * - Verifies `X-Hub-Signature-256` HMAC using META_APP_SECRET
 * - Applies per-IP rate limiting
 * - Deduplicates via `webhook_events` (provider + event_id unique index)
 * - Routes to tenant strictly by `metadata.phone_number_id`
 */
export async function POST(req: NextRequest) {
  const correlationId = req.headers.get("x-correlation-id") ?? createCorrelationId();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const rl = await checkRateLimit(`wa_webhook:${ip}`, 120, 60);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  const appSecret = process.env.META_APP_SECRET ?? "";

  if (!verifyMetaWebhookSignature(rawBody, signature, appSecret)) {
    logger.warn("Rejected WhatsApp webhook: invalid HMAC signature", { correlationId, ip });
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const messages = parseMetaWebhookPayload(payload);
  if (messages.length === 0) {
    // Status updates (sent/delivered/read) are safely acknowledged
    return NextResponse.json({ ok: true, processed: 0, correlationId });
  }

  let processed = 0;
  let duplicates = 0;

  for (const msg of messages) {
    // Idempotency guard: claim event_id before running state machine
    try {
      await prisma.webhookEvent.create({
        data: {
          provider: "META_WHATSAPP",
          eventId: msg.waMessageId,
          eventType: msg.interactiveId ? "message.interactive" : "message.text",
          payloadJson: msg as unknown as object,
        },
      });
    } catch {
      duplicates += 1;
      logger.info("Ignored duplicate WhatsApp webhook event", {
        correlationId,
        waMessageId: msg.waMessageId,
      });
      continue;
    }

    const clinic = await prisma.clinic.findFirst({
      where: { waPhoneNumberId: msg.phoneNumberId, isActive: true },
    });

    if (!clinic) {
      logger.warn("WhatsApp webhook phone_number_id matched no active clinic", {
        correlationId,
        phoneNumberId: msg.phoneNumberId,
      });
      continue;
    }

    // Backfill clinicId on webhook event for tenant observability
    await prisma.webhookEvent.updateMany({
      where: { provider: "META_WHATSAPP", eventId: msg.waMessageId },
      data: { clinicId: clinic.id },
    });

    const result = await handleInboundWhatsAppMessage({
      clinicId: clinic.id,
      waPhone: msg.from,
      contactName: msg.contactName,
      waMessageId: msg.waMessageId,
      text: msg.text,
      interactiveId: msg.interactiveId,
      correlationId,
    });

    // Send outbound responses via Meta Cloud API (skip when aiPaused)
    for (const out of result.outbound) {
      await sendWhatsAppMessage({
        phoneNumberId: clinic.waPhoneNumberId ?? msg.phoneNumberId,
        encryptedAccessToken: clinic.waAccessTokenEncrypted,
        payload: out,
        correlationId,
      });
    }

    processed += 1;
  }

  return NextResponse.json({ ok: true, processed, duplicates, correlationId });
}
