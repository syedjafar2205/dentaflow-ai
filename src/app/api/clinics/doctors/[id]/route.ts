import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  assertTenantOwnership,
  AuthError,
  getSessionFromRequest,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

const UpdateDoctorSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  qualification: z.string().min(2).max(40).optional(),
  specialization: z.string().min(2).max(80).optional(),
  chairLabel: z.string().max(40).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const { id } = await context.params;

    const existing = await prisma.doctor.findUnique({
      where: { id },
      select: { id: true, clinicId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Doctor not found." }, { status: 404 });
    }
    assertTenantOwnership(session, existing.clinicId);

    const parsed = UpdateDoctorSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid doctor update.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const doctor = await prisma.doctor.update({
      where: { id },
      data: {
        ...(d.name !== undefined ? { name: d.name.trim() } : {}),
        ...(d.qualification !== undefined ? { qualification: d.qualification.trim() } : {}),
        ...(d.specialization !== undefined ? { specialization: d.specialization.trim() } : {}),
        ...(d.chairLabel !== undefined ? { chairLabel: d.chairLabel?.trim() || null } : {}),
      },
      select: {
        id: true,
        name: true,
        qualification: true,
        specialization: true,
        chairLabel: true,
        rating: true,
      },
    });

    return NextResponse.json({ doctor });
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

    const existing = await prisma.doctor.findUnique({
      where: { id },
      select: { id: true, clinicId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Doctor not found." }, { status: 404 });
    }
    assertTenantOwnership(session, existing.clinicId);

    await prisma.doctor.update({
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
