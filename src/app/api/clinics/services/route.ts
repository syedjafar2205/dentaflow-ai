import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
  resolveTenantClinicId,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

const CreateServiceSchema = z.object({
  name: z.string().min(2).max(80),
  durationMins: z.coerce.number().int().min(10).max(240).default(30),
  priceInr: z.coerce.number().int().min(0).max(500000),
  aftercareText: z.string().max(500).optional().nullable(),
  isRecallEligible: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));

    const services = await prisma.service.findMany({
      where: { clinicId, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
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

    return NextResponse.json({ services });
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

    const parsed = CreateServiceSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid service details.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const service = await prisma.$transaction(async (tx) => {
      const count = await tx.service.count({ where: { clinicId } });
      const created = await tx.service.create({
        data: {
          clinicId,
          name: d.name.trim(),
          durationMins: d.durationMins,
          priceInr: d.priceInr,
          depositAmountInr: 0,
          aftercareText: d.aftercareText?.trim() || null,
          isRecallEligible: d.isRecallEligible,
          recallIntervalDays: 180,
          sortOrder: count + 1,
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

      const docs = await tx.doctor.findMany({
        where: { clinicId, isActive: true },
        select: { id: true, serviceIds: true },
      });
      for (const doc of docs) {
        if (!doc.serviceIds.includes(created.id)) {
          await tx.doctor.update({
            where: { id: doc.id },
            data: { serviceIds: [...doc.serviceIds, created.id] },
          });
        }
      }

      return created;
    });

    return NextResponse.json({ service }, { status: 201 });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error" },
      { status }
    );
  }
}
