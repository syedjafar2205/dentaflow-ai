import { NextRequest, NextResponse } from "next/server";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
  resolveTenantClinicId,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "RECEPTIONIST"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));

    const conversations = await prisma.conversation.findMany({
      where: { clinicId },
      orderBy: { lastMessageAt: "desc" },
      include: {
        patient: { select: { id: true, name: true, phone: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 30 },
      },
      take: 100,
    });

    return NextResponse.json({ conversations });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}
