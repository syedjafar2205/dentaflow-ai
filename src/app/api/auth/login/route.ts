import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken } from "@/lib/auth";
import { verifyPassword } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  clinicSlug: z
    .string()
    .regex(/^[a-z0-9-]{2,40}$/)
    .optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = await checkRateLimit(`login:${ip}`, 15, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Wait a minute and try again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  let targetClinic: { id: string; slug: string; name: string } | null = null;
  if (parsed.data.clinicSlug) {
    targetClinic = await prisma.clinic.findFirst({
      where: { slug: parsed.data.clinicSlug.toLowerCase(), isActive: true },
      select: { id: true, slug: true, name: true },
    });
    if (!targetClinic) {
      return NextResponse.json({ error: "Hospital not found." }, { status: 404 });
    }
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
  });

  if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  if (targetClinic && user.role !== "SUPER_ADMIN" && user.clinicId !== targetClinic.id) {
    return NextResponse.json(
      { error: "This account does not belong to this hospital." },
      { status: 403 }
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = createSessionToken({
    userId: user.id,
    clinicId: user.clinicId,
    role: user.role,
    name: user.name,
    doctorId: user.doctorId,
  });

  const redirectTo =
    user.role === "SUPER_ADMIN" && !targetClinic
      ? "/admin"
      : targetClinic && user.role === "SUPER_ADMIN"
      ? `/dashboard?clinicId=${targetClinic.id}`
      : "/dashboard";

  const res = NextResponse.json({
    ok: true,
    redirectTo,
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
      clinicId: user.clinicId,
    },
  });

  res.cookies.set("dentaflow_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return res;
}
