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

const ToggleSchema = z.object({
  aiPaused: z.boolean(),
  reason: z.string().max(160).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "RECEPTIONIST"]);
    const { id } = await context.params;
    const parsed = ToggleSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const existing = await prisma.conversation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    assertTenantOwnership(session, existing.clinicId);

    const updated = await prisma.conversation.update({
      where: { id },
      data: {
        aiPaused: parsed.data.aiPaused,
        pausedReason: parsed.data.aiPaused ? (parsed.data.reason ?? "Manual takeover by staff") : null,
        pausedByUserId: parsed.data.aiPaused ? session.userId : null,
        unreadCount: 0,
      },
    });

    await prisma.auditLog.create({
      data: {
        clinicId: existing.clinicId,
        actorUserId: session.userId,
        actorRole: session.role,
        action: parsed.data.aiPaused ? "AI_PAUSED" : "AI_RESUMED",
        entityType: "Conversation",
        entityId: id,
      },
    });

    emitClinicEvent(existing.clinicId, "conversation.updated", {
      conversationId: id,
      aiPaused: updated.aiPaused,
    });

    return NextResponse.json({ conversation: updated });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}
