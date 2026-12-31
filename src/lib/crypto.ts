import { createCipheriv, createDecipheriv, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // NIST recommended 96-bit IV for GCM

/**
 * Password hashing using Node built-in scrypt (zero extra native deps).
 * Format: `salt_hex:hash_hex`.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

function getKeyBuffer(hexKey?: string): Buffer {
  const raw = hexKey ?? process.env.ENCRYPTION_KEY ?? "";
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error("ENCRYPTION_KEY must be a 64-character hex string (32 bytes)");
  }
  return Buffer.from(raw, "hex");
}

/**
 * Encrypts sensitive credentials (WhatsApp access tokens, Razorpay secrets)
 * at rest using AES-256-GCM. Format: `iv_b64:authTag_b64:ciphertext_b64`.
 */
export function encryptSecret(plaintext: string, hexKey?: string): string {
  const key = getKeyBuffer(hexKey);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(payload: string, hexKey?: string): string {
  const key = getKeyBuffer(hexKey);
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const encrypted = Buffer.from(dataB64, "base64");
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

/**
 * Constant-time HMAC-SHA256 verification for Meta X-Hub-Signature-256
 * (header value like `sha256=<hex>`) and Razorpay X-Razorpay-Signature (`<hex>`).
 */
export function verifyHmacSha256(
  rawBody: string | Buffer,
  signatureHeader: string | null,
  secret: string,
  prefix = ""
): boolean {
  if (!signatureHeader || !secret) return false;
  const providedHex = prefix ? signatureHeader.replace(new RegExp(`^${prefix}`), "") : signatureHeader;
  if (!/^[0-9a-fA-F]+$/.test(providedHex)) return false;

  const expectedHex = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(providedHex.toLowerCase(), "hex");
  const b = Buffer.from(expectedHex.toLowerCase(), "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
