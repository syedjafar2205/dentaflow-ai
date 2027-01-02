import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
  resolveTenantClinicId,
} from "@/lib/auth";
import { createAtomicBooking, NotFoundError, SlotConflictError } from "@/lib/booking";
import { prisma } from "@/lib/db";

const WalkInSchema = z.object({
  patientName: z.string().min(2).max(100),
  patientPhone: z.string().min(10).max(16),
  doctorId: z.string().min(1),
  serviceId: z.string().min(1),
  slotStartIso: z.string().datetime(),
  paymentMethod: z.enum(["PAY_AT_CLINIC", "CASH", "CARD", "UPI_LINK"]).default("PAY_AT_CLINIC"),
  painNote: z.string().max(300).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));

    const whereClause =
      session.role === "DOCTOR" && session.doctorId
        ? { clinicId, doctorId: session.doctorId }
        : { clinicId };

    const appointments = await prisma.appointment.findMany({
      where: whereClause,
      orderBy: { slotStart: "asc" },
      include: {
        patient: { select: { id: true, name: true, phone: true } },
        doctor: { select: { id: true, name: true, chairLabel: true, specialization: true } },
        service: { select: { id: true, name: true, durationMins: true } },
      },
      take: 200,
    });

    return NextResponse.json({ appointments });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "RECEPTIONIST"]);
    const body = await req.json();
    const parsed = WalkInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
    }

    // Never trust client-supplied clinicId or price for non-SUPER_ADMIN users
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));
    const d = parsed.data;

    const patient = await prisma.patient.upsert({
      where: { clinicId_phone: { clinicId, phone: d.patientPhone } },
      update: { name: d.patientName },
      create: { clinicId, phone: d.patientPhone, name: d.patientName },
    });

    const appointment = await createAtomicBooking({
      clinicId,
      patientId: patient.id,
      doctorId: d.doctorId,
      serviceId: d.serviceId,
      slotStart: new Date(d.slotStartIso),
      paymentMethod: d.paymentMethod,
      source: "WALK_IN",
      triage: d.painNote
        ? {
            hasPain: true,
            severity: "MILD",
            location: null,
            summary: d.painNote,
            rawNote: d.painNote,
          }
        : undefined,
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (err) {
    if (err instanceof SlotConflictError) {
      return NextResponse.json(
        { error: err.message, alternativeSlots: err.alternativeSlots },
        { status: 409 }
      );
    }
    if (err instanceof NotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}
