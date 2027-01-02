import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
} from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";
import { prisma } from "@/lib/db";

const UpsertStaffSchema = z.object({
  clinicId: z.string().min(1),
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  role: z.enum(["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"]),
});

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN"]);

    const parsed = UpsertStaffSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide valid name, email, role, and password (min 8 chars)." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const clinic = await prisma.clinic.findUnique({
      where: { id: d.clinicId },
      select: { id: true },
    });
    if (!clinic) {
      return NextResponse.json({ error: "Hospital not found." }, { status: 404 });
    }

    const email = d.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && (existing.role === "SUPER_ADMIN" || existing.clinicId !== d.clinicId)) {
      return NextResponse.json(
        { error: "This email already belongs to another account." },
        { status: 409 }
      );
    }

    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: d.name.trim(),
            role: d.role,
            passwordHash: hashPassword(d.password),
            isActive: true,
          },
          select: { id: true, name: true, email: true, role: true, clinicId: true },
        })
      : await prisma.user.create({
          data: {
            clinicId: d.clinicId,
            name: d.name.trim(),
            email,
            role: d.role,
            passwordHash: hashPassword(d.password),
          },
          select: { id: true, name: true, email: true, role: true, clinicId: true },
        });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error" },
      { status }
    );
  }
}
