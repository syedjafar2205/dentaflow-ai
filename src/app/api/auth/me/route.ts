import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    return NextResponse.json({
      authenticated: true,
      user: {
        userId: session.userId,
        name: session.name,
        role: session.role,
        clinicId: session.clinicId,
        doctorId: session.doctorId ?? null,
      },
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
}
