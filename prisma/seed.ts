import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { hashPassword } from "../src/lib/crypto";

const prisma = new PrismaClient();

async function main() {
  const waPhoneNumberId = process.env.META_PHONE_NUMBER_ID?.trim() || undefined;
  const hospitalDetails = {
    name: "Smile Superspeciality Dental Hospital",
    phone: "+91 98661 32552",
    email: "desk@smilesuperspecialitynandyal.in",
    address: "Besides Pallas Pride Hotel, Nandyal Atmakur Road, Sanjeeva Nagar",
    city: "Nandyal",
    state: "Andhra Pradesh",
    googleMapsUrl: "https://share.google/cOqij4hgemk16Z9v9",
    googleReviewUrl: "https://share.google/cOqij4hgemk16Z9v9",
    timezone: "Asia/Kolkata",
    chairCount: 3,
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
    ...(waPhoneNumberId ? { waPhoneNumberId } : {}),
  };

  const clinic = await prisma.clinic.upsert({
    where: { slug: "bright-smile-dental" },
    update: hospitalDetails,
    create: {
      slug: "bright-smile-dental",
      ...hospitalDetails,
    },
  });

  const servicesData = [
    {
      name: "Checkup + Cleaning",
      durationMins: 30,
      priceInr: 800,
      depositAmountInr: 0,
      isRecallEligible: true,
      recallIntervalDays: 180,
      aftercareText: "• Avoid hot drinks for 1 hour\n• Brush gently tonight\n• Rinse with warm salt water",
      sortOrder: 1,
    },
    {
      name: "Teeth Whitening",
      durationMins: 60,
      priceInr: 4500,
      depositAmountInr: 0,
      isRecallEligible: false,
      aftercareText: "• Avoid coffee, tea, and turmeric for 48 hours\n• Use desensitizing toothpaste if needed",
      sortOrder: 2,
    },
    {
      name: "Dental Filling",
      durationMins: 45,
      priceInr: 1500,
      depositAmountInr: 0,
      isRecallEligible: false,
      aftercareText: "• Avoid chewing on the filled side for 2 hours\n• Call us if bite feels high",
      sortOrder: 3,
    },
    {
      name: "Root Canal Consultation",
      durationMins: 45,
      priceInr: 500,
      depositAmountInr: 0,
      isRecallEligible: false,
      aftercareText: "• Take prescribed medication on time\n• Stick to soft food until crown placement",
      sortOrder: 4,
    },
    {
      name: "Braces Consultation",
      durationMins: 30,
      priceInr: 500,
      depositAmountInr: 0,
      isRecallEligible: false,
      sortOrder: 5,
    },
  ];

  const services = [];
  for (const s of servicesData) {
    const existing = await prisma.service.findFirst({
      where: { clinicId: clinic.id, name: s.name },
    });
    const row =
      existing ??
      (await prisma.service.create({
        data: { clinicId: clinic.id, ...s },
      }));
    services.push(row);
  }

  const doctorsData = [
    { name: "Dr. Sara Malik", qualification: "MDS", specialization: "General Dentistry", chairLabel: "Chair 1", rating: 4.9 },
    { name: "Dr. Omar Khan", qualification: "MDS", specialization: "Orthodontics", chairLabel: "Chair 2", rating: 4.8 },
    { name: "Dr. Priya Nair", qualification: "MDS", specialization: "Endodontics", chairLabel: "Chair 3", rating: 4.9 },
  ];

  for (const d of doctorsData) {
    let doctor = await prisma.doctor.findFirst({ where: { clinicId: clinic.id, name: d.name } });
    if (!doctor) {
      doctor = await prisma.doctor.create({
        data: {
          clinicId: clinic.id,
          ...d,
          serviceIds: services.map((s) => s.id),
        },
      });
      for (const dayOfWeek of [1, 2, 3, 4, 5, 6]) {
        await prisma.doctorSchedule.upsert({
          where: { doctorId_dayOfWeek: { doctorId: doctor.id, dayOfWeek } },
          update: {},
          create: {
            clinicId: clinic.id,
            doctorId: doctor.id,
            dayOfWeek,
            startTime: dayOfWeek === 6 ? "10:00" : "09:30",
            endTime: dayOfWeek === 6 ? "18:00" : "19:30",
            breakStart: "13:30",
            breakEnd: "14:30",
            isActive: true,
          },
        });
      }
    }

    await prisma.doctorSchedule.upsert({
      where: { doctorId_dayOfWeek: { doctorId: doctor.id, dayOfWeek: 0 } },
      update: {
        startTime: "09:30",
        endTime: "14:00",
        breakStart: null,
        breakEnd: null,
        isActive: true,
      },
      create: {
        clinicId: clinic.id,
        doctorId: doctor.id,
        dayOfWeek: 0,
        startTime: "09:30",
        endTime: "14:00",
        breakStart: null,
        breakEnd: null,
        isActive: true,
      },
    });
  }

  const patient = await prisma.patient.upsert({
    where: { clinicId_phone: { clinicId: clinic.id, phone: "919876543210" } },
    update: {},
    create: {
      clinicId: clinic.id,
      phone: "919876543210",
      name: "Neha Verma",
    },
  });

  const firstDoctor = await prisma.doctor.findFirst({ where: { clinicId: clinic.id } });
  const firstService = services[3] ?? services[0];
  if (firstDoctor && firstService) {
    const slotStart = fromZonedTime("2027-01-05T16:30:00", "Asia/Kolkata");
    const slotEnd = new Date(slotStart.getTime() + firstService.durationMins * 60_000);
    await prisma.appointment.upsert({
      where: { clinicId_bookingCode: { clinicId: clinic.id, bookingCode: "DN-1042" } },
      update: {},
      create: {
        clinicId: clinic.id,
        bookingCode: "DN-1042",
        patientId: patient.id,
        doctorId: firstDoctor.id,
        serviceId: firstService.id,
        slotStart,
        slotEnd,
        status: "CONFIRMED",
        priceInr: firstService.priceInr,
        depositAmountInr: 0,
        paymentMethod: "PAY_AT_CLINIC",
        source: "WHATSAPP",
        triageHasPain: true,
        triageSeverity: "SEVERE",
        triageLocation: "lower left",
        triageSummary: "Severe throbbing pain in lower left molar since last night.",
        triageRawNote: "Yes, severe throbbing pain in lower left tooth",
      },
    });
  }

  const adminEmail = "admin@brightsmiledental.in";
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const generatedPassword =
      process.env.SEED_ADMIN_PASSWORD ?? randomBytes(12).toString("base64url");
    await prisma.user.create({
      data: {
        clinicId: clinic.id,
        email: adminEmail,
        name: "Clinic Admin",
        role: "CLINIC_ADMIN",
        passwordHash: hashPassword(generatedPassword),
      },
    });
    if (!process.env.RENDER && !process.env.SEED_ADMIN_PASSWORD) {
      console.log(`Created admin login: ${adminEmail}`);
      console.log(`One-time generated password: ${generatedPassword}`);
    }
  }

  console.log(`Seeded DentaFlow AI clinic: ${clinic.name} (${clinic.id})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
