import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
  resolveTenantClinicId,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const CreateDoctorSchema = z.object({
  name: z.string().min(2).max(80),
  qualification: z.string().min(2).max(40).default("BDS"),
  specialization: z.string().min(2).max(80).default("General Dentistry"),
  chairLabel: z.string().max(40).optional().nullable(),
  startTime: z.string().regex(timeRegex).default("09:30"),
  endTime: z.string().regex(timeRegex).default("20:30"),
  breakStart: z.string().regex(timeRegex).optional().nullable(),
  breakEnd: z.string().regex(timeRegex).optional().nullable(),
  sundayOpen: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));

    const doctors = await prisma.doctor.findMany({
      where: { clinicId, isActive: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        qualification: true,
        specialization: true,
        chairLabel: true,
        rating: true,
        schedules: {
          orderBy: { dayOfWeek: "asc" },
          select: {
            dayOfWeek: true,
            startTime: true,
            endTime: true,
            breakStart: true,
            breakEnd: true,
            isActive: true,
          },
        },
      },
    });

    return NextResponse.json({ doctors });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error" },
      { status }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));

    const parsed = CreateDoctorSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid doctor details.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const doctor = await prisma.$transaction(async (tx) => {
      const services = await tx.service.findMany({
        where: { clinicId, isActive: true },
        select: { id: true },
      });

      const created = await tx.doctor.create({
        data: {
          clinicId,
          name: d.name.trim(),
          qualification: d.qualification.trim(),
          specialization: d.specialization.trim(),
          chairLabel: d.chairLabel?.trim() || null,
          serviceIds: services.map((s) => s.id),
        },
      });

      for (let dayOfWeek = 1; dayOfWeek <= 6; dayOfWeek++) {
        await tx.doctorSchedule.create({
          data: {
            clinicId,
            doctorId: created.id,
            dayOfWeek,
            startTime: d.startTime,
            endTime: d.endTime,
            breakStart: d.breakStart ?? null,
            breakEnd: d.breakEnd ?? null,
            isActive: true,
          },
        });
      }

      if (d.sundayOpen) {
        await tx.doctorSchedule.create({
          data: {
            clinicId,
            doctorId: created.id,
            dayOfWeek: 0,
            startTime: "09:30",
            endTime: "14:00",
            breakStart: null,
            breakEnd: null,
            isActive: true,
          },
        });
      }

      return created;
    });

    return NextResponse.json({ doctor }, { status: 201 });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error" },
      { status }
    );
  }
}
