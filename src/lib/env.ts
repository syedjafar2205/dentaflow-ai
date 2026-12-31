import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid PostgreSQL connection URL"),
  REDIS_URL: z.string().url("REDIS_URL must be a valid Redis connection URL"),
  META_APP_SECRET: z.string().min(8, "META_APP_SECRET is required"),
  META_VERIFY_TOKEN: z.string().min(4).default("dentaflow-verify"),
  META_GRAPH_API_VERSION: z.string().default("v21.0"),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "ENCRYPTION_KEY must be a 64-character hex string (32 bytes for AES-256-GCM)"),
  OPENAI_API_KEY: z.string().min(10, "OPENAI_API_KEY is required"),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  SESSION_SECRET: z.string().min(16, "SESSION_SECRET must be at least 16 characters"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

/**
 * Validates all required environment variables at startup using Zod.
 * Throws a descriptive error immediately if any required key is missing or malformed.
 */
export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

/** Test helper to clear memoized env after mutating process.env */
export function resetEnvCache(): void {
  cachedEnv = null;
}

/**
 * Strictly validate on module import when invoked directly via
 * `import "src/lib/env"` in production or worker entrypoints.
 */
export function assertEnvValid(): AppEnv {
  return getEnv();
}
