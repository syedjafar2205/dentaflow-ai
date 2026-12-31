import { NextRequest, NextResponse } from "next/server";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
  resolveTenantClinicId,
} from "@/lib/auth";
import { prisma } from "@/lib/db";

/**
 * Returns the authenticated clinic's active doctors and services for the
 * dashboard board and walk-in booking modal (strictly tenant-isolated).
 */
export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));

    const [doctors, services] = await Promise.all([
      prisma.doctor.findMany({
        where: { clinicId, isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, chairLabel: true, specialization: true },
      }),
      prisma.service.findMany({
        where: { clinicId, isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, durationMins: true, priceInr: true },
      }),
    ]);

    return NextResponse.json({ doctors, services });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}
