import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "dentaflow-ai",
    timezone: "Asia/Kolkata",
    timestamp: new Date().toISOString(),
  });
}
