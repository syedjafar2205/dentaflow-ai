import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  runAiReceptionist,
  type ClinicKnowledgeBase,
} from "@/lib/ai-receptionist";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

const RequestSchema = z.object({
  message: z.string().min(1).max(600),
  clinicSlug: z.string().min(1).max(80).optional(),
});

const SAMPLE_CLINIC: ClinicKnowledgeBase = {
  name: "Bright Smile Dental Hospital",
  phone: "+91 98201 12233",
  address: "12 MG Road, Indiranagar",
  city: "Bengaluru",
  timezone: "Asia/Kolkata",
  googleMapsUrl: "https://maps.google.com/?q=Bright+Smile+Dental+Indiranagar",
  workingHoursSummary: "Mon–Fri 9:30 AM – 8:00 PM, Sat 10:00 AM – 6:00 PM, Sun Closed",
  services: [
    { name: "Checkup + Cleaning", durationMins: 30, priceInr: 800, depositAmountInr: 200 },
    { name: "Teeth Whitening", durationMins: 60, priceInr: 4500, depositAmountInr: 500 },
    { name: "Dental Filling", durationMins: 45, priceInr: 1500, depositAmountInr: 300 },
    { name: "Root Canal Consultation", durationMins: 45, priceInr: 500, depositAmountInr: 200 },
    { name: "Braces Consultation", durationMins: 30, priceInr: 500, depositAmountInr: 0 },
  ],
  doctors: [
    { name: "Dr. Sara Malik", specialization: "General Dentistry", rating: 4.9 },
    { name: "Dr. Omar Khan", specialization: "Orthodontics", rating: 4.8 },
    { name: "Dr. Priya Nair", specialization: "Endodontics", rating: 4.9 },
  ],
};

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = await checkRateLimit(`ai_receptionist:${ip}`, 30, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many messages. Wait a moment and try again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a short question or request." }, { status: 400 });
  }

  let knowledge: ClinicKnowledgeBase = SAMPLE_CLINIC;
  let source: "database" | "sample" = "sample";

  if (parsed.data.clinicSlug && process.env.DATABASE_URL) {
    try {
      const clinic = await prisma.clinic.findFirst({
        where: { slug: parsed.data.clinicSlug, isActive: true },
        include: {
          services: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
          doctors: { where: { isActive: true }, orderBy: { name: "asc" } },
        },
      });
      if (clinic) {
        source = "database";
        knowledge = {
          name: clinic.name,
          phone: clinic.phone,
          address: clinic.address,
          city: clinic.city,
          timezone: clinic.timezone,
          googleMapsUrl: clinic.googleMapsUrl,
          workingHoursSummary: "Mon–Sat clinic hours (IST)",
          services: clinic.services.map((s) => ({
            name: s.name,
            durationMins: s.durationMins,
            priceInr: s.priceInr,
            depositAmountInr: s.depositAmountInr,
          })),
          doctors: clinic.doctors.map((d) => ({
            name: d.name,
            specialization: d.specialization,
            rating: d.rating,
          })),
        };
      }
    } catch {
      // Gracefully serve sample clinic knowledge when DB isn't attached
    }
  }

  const result = await runAiReceptionist(parsed.data.message, knowledge);
  return NextResponse.json({ ...result, source, clinicName: knowledge.name });
}
