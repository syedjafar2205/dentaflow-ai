import { createHmac, timingSafeEqual } from "node:crypto";
import type { Role } from "@prisma/client";
import { NextRequest } from "next/server";

export interface SessionPayload {
  userId: string;
  clinicId: string | null; // null only for SUPER_ADMIN
  role: Role;
  name: string;
  doctorId?: string | null;
  exp: number;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new AuthError("Server misconfiguration: SESSION_SECRET is not configured", 500);
  }
  return "dev-only-local-ephemeral-secret-not-for-prod";
}

function sign(data: string): string {
  return createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
}

export function createSessionToken(payload: Omit<SessionPayload, "exp">, ttlSeconds = 60 * 60 * 12): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload {
  if (!token) throw new AuthError("Authentication required", 401);
  const parts = token.split(".");
  if (parts.length !== 2) throw new AuthError("Malformed session token", 401);
  const [encoded, providedSig] = parts;
  const expectedSig = sign(encoded);

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new AuthError("Invalid session signature", 401);
  }

  let parsed: SessionPayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
  } catch {
    throw new AuthError("Invalid session payload", 401);
  }

  if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
    throw new AuthError("Session expired", 401);
  }
  return parsed;
}

export function getSessionFromRequest(req: NextRequest): SessionPayload {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return verifySessionToken(authHeader.slice(7));
  }
  const cookieToken = req.cookies.get("dentaflow_session")?.value;
  return verifySessionToken(cookieToken);
}

/**
 * Enforces role-based access control on every API route.
 * Never trusts client-supplied `clinic_id` or `role`.
 */
export function requireRole(session: SessionPayload, allowedRoles: Role[]): void {
  if (!allowedRoles.includes(session.role)) {
    throw new AuthError("Forbidden: insufficient role permissions", 403);
  }
}

/**
 * Resolves the effective tenant `clinicId` strictly from the authenticated session.
 * - Non-SUPER_ADMIN users are locked to `session.clinicId`.
 * - Attempting to access a different `requestedClinicId` throws 403 immediately.
 */
export function resolveTenantClinicId(
  session: SessionPayload,
  requestedClinicId?: string | null
): string {
  if (session.role === "SUPER_ADMIN") {
    const target = requestedClinicId ?? session.clinicId;
    if (!target) {
      throw new AuthError("SUPER_ADMIN must specify a clinic_id", 400);
    }
    return target;
  }

  if (!session.clinicId) {
    throw new AuthError("User account is not bound to a clinic", 403);
  }

  if (requestedClinicId && requestedClinicId !== session.clinicId) {
    throw new AuthError("Forbidden: cross-tenant access denied", 403);
  }

  return session.clinicId;
}

/**
 * Pure helper for asserting record ownership inside services & tests.
 */
export function assertTenantOwnership(
  session: Pick<SessionPayload, "role" | "clinicId">,
  recordClinicId: string
): void {
  if (session.role === "SUPER_ADMIN") return;
  if (!session.clinicId || session.clinicId !== recordClinicId) {
    throw new AuthError("Forbidden: cross-tenant resource access denied", 403);
  }
}
