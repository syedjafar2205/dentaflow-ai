import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  assertTenantOwnership,
  AuthError,
  getSessionFromRequest,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

const UpdateServiceSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  durationMins: z.coerce.number().int().min(10).max(240).optional(),
  priceInr: z.coerce.number().int().min(0).max(500000).optional(),
  aftercareText: z.string().max(500).optional().nullable(),
  isRecallEligible: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const { id } = await context.params;

    const existing = await prisma.service.findUnique({
      where: { id },
      select: { id: true, clinicId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Service not found." }, { status: 404 });
    }
    assertTenantOwnership(session, existing.clinicId);

    const parsed = UpdateServiceSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid service update.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const service = await prisma.service.update({
      where: { id },
      data: {
        ...(d.name !== undefined ? { name: d.name.trim() } : {}),
        ...(d.durationMins !== undefined ? { durationMins: d.durationMins } : {}),
        ...(d.priceInr !== undefined ? { priceInr: d.priceInr } : {}),
        ...(d.aftercareText !== undefined ? { aftercareText: d.aftercareText?.trim() || null } : {}),
        ...(d.isRecallEligible !== undefined ? { isRecallEligible: d.isRecallEligible } : {}),
      },
      select: {
        id: true,
        name: true,
        durationMins: true,
        priceInr: true,
        aftercareText: true,
        isRecallEligible: true,
        sortOrder: true,
      },
    });

    return NextResponse.json({ service });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error" },
      { status }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const { id } = await context.params;

    const existing = await prisma.service.findUnique({
      where: { id },
      select: { id: true, clinicId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Service not found." }, { status: 404 });
    }
    assertTenantOwnership(session, existing.clinicId);

    await prisma.service.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error" },
      { status }
    );
  }
}
