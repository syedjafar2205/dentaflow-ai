import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  assertTenantOwnership,
  AuthError,
  getSessionFromRequest,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { schedule6MonthRecallJob } from "@/lib/queues";
import { emitClinicEvent } from "@/lib/sse";
import { buildTextPayload, sendWhatsAppMessage } from "@/lib/whatsapp";

const StatusSchema = z.object({
  status: z.enum(["CONFIRMED", "DEPOSIT_PAID", "IN_CHAIR", "COMPLETED", "NO_SHOW", "CANCELLED"]),
  cancelReason: z.string().max(240).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN", "CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = StatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status payload" }, { status: 400 });
    }

    const existing = await prisma.appointment.findUnique({
      where: { id },
      include: { clinic: true, patient: true, service: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }

    assertTenantOwnership(session, existing.clinicId);

    // Doctors may only transition their own appointments to IN_CHAIR / COMPLETED
    if (session.role === "DOCTOR") {
      if (existing.doctorId !== session.doctorId) {
        throw new AuthError("Doctors can only update their own appointments", 403);
      }
      if (!["IN_CHAIR", "COMPLETED"].includes(parsed.data.status)) {
        throw new AuthError("Doctors can only mark IN_CHAIR or COMPLETED", 403);
      }
    }

    const updated = await prisma.appointment.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        cancelReason: parsed.data.cancelReason ?? existing.cancelReason,
      },
    });

    await prisma.auditLog.create({
      data: {
        clinicId: existing.clinicId,
        actorUserId: session.userId,
        actorRole: session.role,
        action: "APPOINTMENT_STATUS_CHANGED",
        entityType: "Appointment",
        entityId: existing.id,
        metadataJson: { from: existing.status, to: parsed.data.status },
      },
    });

    // Post-visit aftercare + Google Review + 6-month recall loop
    if (parsed.data.status === "COMPLETED" && !existing.aftercareSentAt) {
      const tips =
        existing.service.aftercareText ??
        "• Avoid hot drinks for 1 hour\n• Brush gently tonight\n• Rinse with warm salt water";
      const reviewLine = existing.clinic.googleReviewUrl
        ? `\n\nHow was your visit? Leave us a quick Google Review:\n${existing.clinic.googleReviewUrl}`
        : "";

      await sendWhatsAppMessage({
        phoneNumberId: existing.clinic.waPhoneNumberId ?? "",
        encryptedAccessToken: existing.clinic.waAccessTokenEncrypted,
        payload: buildTextPayload(
          existing.patient.phone,
          `*Aftercare tips for your ${existing.service.name}:*\n${tips}${reviewLine}`
        ),
      }).catch(() => undefined);

      const recallDate = existing.service.isRecallEligible
        ? new Date(Date.now() + existing.service.recallIntervalDays * 86400 * 1000)
        : null;

      await prisma.appointment.update({
        where: { id: existing.id },
        data: { aftercareSentAt: new Date(), recallScheduledFor: recallDate },
      });

      if (existing.service.isRecallEligible) {
        await schedule6MonthRecallJob({
          clinicId: existing.clinicId,
          appointmentId: existing.id,
          patientId: existing.patientId,
          intervalDays: existing.service.recallIntervalDays,
        }).catch(() => undefined);
      }
    }

    emitClinicEvent(existing.clinicId, "appointment.updated", {
      appointmentId: updated.id,
      bookingCode: existing.bookingCode,
      status: updated.status,
    });

    return NextResponse.json({ appointment: updated });
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status });
  }
}
