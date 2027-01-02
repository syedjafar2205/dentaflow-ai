import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getSessionFromRequest,
  requireRole,
} from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";
import { prisma } from "@/lib/db";

const CreateClinicSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().max(40).optional(),
  phone: z.string().min(8).max(20),
  address: z.string().min(4).max(300),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  googleMapsUrl: z.string().url().optional().or(z.literal("")),
  waPhoneNumberId: z.string().max(40).optional().or(z.literal("")),
  doctorName: z.string().min(2).max(80).optional().or(z.literal("")),
  adminName: z.string().min(2).max(80),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(8).max(100),
});

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

const DEFAULT_SERVICES = [
  { name: "Checkup + Cleaning", durationMins: 30, priceInr: 500, isRecallEligible: true, recallIntervalDays: 180, sortOrder: 1 },
  { name: "Root Canal Consultation", durationMins: 45, priceInr: 500, isRecallEligible: false, sortOrder: 2 },
  { name: "Dental Filling", durationMins: 45, priceInr: 1200, isRecallEligible: false, sortOrder: 3 },
  { name: "Teeth Whitening", durationMins: 60, priceInr: 4000, isRecallEligible: false, sortOrder: 4 },
  { name: "Braces Consultation", durationMins: 30, priceInr: 500, isRecallEligible: false, sortOrder: 5 },
];

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    requireRole(session, ["SUPER_ADMIN"]);

    const clinics = await prisma.clinic.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        name: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        waPhoneNumberId: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            appointments: true,
            patients: true,
            doctors: true,
            users: true,
          },
        },
        users: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    return NextResponse.json({ clinics });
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
    requireRole(session, ["SUPER_ADMIN"]);

    const parsed = CreateClinicSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Check all required hospital fields.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const slug = toSlug(d.slug?.trim() || d.name);
    if (!/^[a-z0-9-]{3,32}$/.test(slug)) {
      return NextResponse.json(
        { error: "URL slug must be 3-32 lowercase letters, numbers, or hyphens." },
        { status: 400 }
      );
    }

    const existingSlug = await prisma.clinic.findUnique({ where: { slug } });
    if (existingSlug) {
      return NextResponse.json(
        { error: `The short URL /c/${slug} is already taken. Choose another slug.` },
        { status: 409 }
      );
    }

    const waPhoneNumberId = d.waPhoneNumberId?.trim() || null;
    if (waPhoneNumberId) {
      const existingWa = await prisma.clinic.findUnique({ where: { waPhoneNumberId } });
      if (existingWa) {
        return NextResponse.json(
          { error: `WhatsApp Phone Number ID ${waPhoneNumberId} is already assigned to another hospital.` },
          { status: 409 }
        );
      }
    }

    const adminEmail = d.adminEmail.toLowerCase().trim();
    const existingEmail = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (existingEmail) {
      return NextResponse.json(
        { error: "That admin email is already registered." },
        { status: 409 }
      );
    }

    const googleMapsUrl = d.googleMapsUrl?.trim() || null;
    const doctorName = d.doctorName?.trim() || "Chief Dental Surgeon";

    const clinic = await prisma.$transaction(async (tx) => {
      const createdClinic = await tx.clinic.create({
        data: {
          slug,
          name: d.name.trim(),
          phone: d.phone.trim(),
          address: d.address.trim(),
          city: d.city.trim(),
          state: d.state.trim(),
          googleMapsUrl,
          googleReviewUrl: googleMapsUrl,
          waPhoneNumberId,
          timezone: "Asia/Kolkata",
          chairCount: 2,
          workingHoursJson: {
            mon: { open: "09:30", close: "20:30", closed: false },
            tue: { open: "09:30", close: "20:30", closed: false },
            wed: { open: "09:30", close: "20:30", closed: false },
            thu: { open: "09:30", close: "20:30", closed: false },
            fri: { open: "09:30", close: "20:30", closed: false },
            sat: { open: "09:30", close: "20:30", closed: false },
            sun: { open: "09:30", close: "14:00", closed: false },
          },
          holidaysJson: ["2027-01-26", "2027-08-15", "2027-10-02"],
        },
      });

      const createdServiceIds: string[] = [];
      for (const s of DEFAULT_SERVICES) {
        const svc = await tx.service.create({
          data: {
            clinicId: createdClinic.id,
            name: s.name,
            durationMins: s.durationMins,
            priceInr: s.priceInr,
            depositAmountInr: 0,
            isRecallEligible: s.isRecallEligible,
            recallIntervalDays: s.recallIntervalDays ?? 180,
            sortOrder: s.sortOrder,
          },
        });
        createdServiceIds.push(svc.id);
      }

      const doctor = await tx.doctor.create({
        data: {
          clinicId: createdClinic.id,
          name: doctorName,
          qualification: "MDS",
          specialization: "General Dentistry",
          chairLabel: "Chair 1",
          serviceIds: createdServiceIds,
        },
      });

      for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
        await tx.doctorSchedule.create({
          data: {
            clinicId: createdClinic.id,
            doctorId: doctor.id,
            dayOfWeek,
            startTime: "09:30",
            endTime: dayOfWeek === 0 ? "14:00" : "20:30",
            breakStart: dayOfWeek === 0 ? null : "13:30",
            breakEnd: dayOfWeek === 0 ? null : "14:30",
            isActive: true,
          },
        });
      }

      await tx.user.create({
        data: {
          clinicId: createdClinic.id,
          name: d.adminName.trim(),
          email: adminEmail,
          role: "CLINIC_ADMIN",
          passwordHash: hashPassword(d.adminPassword),
        },
      });

      return createdClinic;
    });

    return NextResponse.json(
      {
        clinic: {
          id: clinic.id,
          slug: clinic.slug,
          name: clinic.name,
          city: clinic.city,
          state: clinic.state,
          waPhoneNumberId: clinic.waPhoneNumberId,
        },
        loginPath: `/c/${clinic.slug}`,
      },
      { status: 201 }
    );
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error" },
      { status }
    );
  }
}
