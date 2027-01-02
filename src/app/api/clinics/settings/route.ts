import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
  resolveTenantClinicId,
} from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/db";

const UpdateSettingsSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  address: z.string().min(4).max(300).optional(),
  googleMapsUrl: z.string().url().optional().nullable(),
  googleReviewUrl: z.string().url().optional().nullable(),
  holidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  waPhoneNumberId: z.string().min(4).optional().nullable(),
  waAccessToken: z.string().min(10).optional(),
  razorpayKeyId: z.string().min(4).optional().nullable(),
  razorpayKeySecret: z.string().min(8).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));

    const clinic = await prisma.clinic.findUnique({
      where: { id: clinicId },
      select: {
        id: true,
        name: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        timezone: true,
        googleMapsUrl: true,
        googleReviewUrl: true,
        holidaysJson: true,
        workingHoursJson: true,
        waPhoneNumberId: true,
        razorpayKeyId: true,
        // Never return raw encrypted secrets in API responses
      },
    });

    return NextResponse.json({ clinic });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "DOCTOR"]);
    const clinicId = resolveTenantClinicId(session, req.nextUrl.searchParams.get("clinicId"));
    const parsed = UpdateSettingsSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settings", issues: parsed.error.issues }, { status: 400 });
    }

    const d = parsed.data;
    const updated = await prisma.clinic.update({
      where: { id: clinicId },
      data: {
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.address !== undefined ? { address: d.address } : {}),
        ...(d.googleMapsUrl !== undefined ? { googleMapsUrl: d.googleMapsUrl } : {}),
        ...(d.googleReviewUrl !== undefined ? { googleReviewUrl: d.googleReviewUrl } : {}),
        ...(d.holidays !== undefined ? { holidaysJson: d.holidays } : {}),
        ...(d.waPhoneNumberId !== undefined ? { waPhoneNumberId: d.waPhoneNumberId } : {}),
        ...(d.waAccessToken ? { waAccessTokenEncrypted: encryptSecret(d.waAccessToken) } : {}),
        ...(d.razorpayKeyId !== undefined ? { razorpayKeyId: d.razorpayKeyId } : {}),
        ...(d.razorpayKeySecret
          ? { razorpayKeySecretEncrypted: encryptSecret(d.razorpayKeySecret) }
          : {}),
      },
      select: { id: true, name: true, updatedAt: true },
    });

    await prisma.auditLog.create({
      data: {
        clinicId,
        actorUserId: session.userId,
        actorRole: session.role,
        action: "SETTINGS_UPDATED",
        entityType: "Clinic",
        entityId: clinicId,
      },
    });

    return NextResponse.json({ clinic: updated });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}
