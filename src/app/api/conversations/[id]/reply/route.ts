import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  assertTenantOwnership,
  AuthError,
  getSessionFromRequest,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { emitClinicEvent } from "@/lib/sse";
import { buildTextPayload, sendWhatsAppMessage } from "@/lib/whatsapp";

const ReplySchema = z.object({
  body: z.string().min(1).max(2000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "RECEPTIONIST"]);
    const { id } = await context.params;
    const parsed = ReplySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Reply body required" }, { status: 400 });
    }

    const convo = await prisma.conversation.findUnique({
      where: { id },
      include: { clinic: true },
    });
    if (!convo) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    assertTenantOwnership(session, convo.clinicId);

    // Send live WhatsApp text
    const sent = await sendWhatsAppMessage({
      phoneNumberId: convo.clinic.waPhoneNumberId ?? "",
      encryptedAccessToken: convo.clinic.waAccessTokenEncrypted,
      payload: buildTextPayload(convo.waPhone, parsed.data.body),
    });

    const msg = await prisma.message.create({
      data: {
        clinicId: convo.clinicId,
        conversationId: convo.id,
        waMessageId: sent.waMessageId,
        direction: "OUTBOUND",
        senderKind: "STAFF",
        messageType: "TEXT",
        body: parsed.data.body,
      },
    });

    await prisma.conversation.update({
      where: { id: convo.id },
      data: {
        aiPaused: true,
        aiHandled: false,
        unreadCount: 0,
        lastMessageAt: new Date(),
        lastMessageText: parsed.data.body,
      },
    });

    emitClinicEvent(convo.clinicId, "message.created", {
      conversationId: convo.id,
      body: parsed.data.body,
      senderKind: "STAFF",
    });

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}
