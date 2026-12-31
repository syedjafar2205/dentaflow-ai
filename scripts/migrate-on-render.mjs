import { execSync } from "node:child_process";

if (process.env.RENDER === "true" && process.env.DATABASE_URL) {
  console.log("[DentaFlow] Running Prisma migrations on Render...");
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: {
      ...process.env,
      PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "1",
    },
  });

  console.log("[DentaFlow] Ensuring default clinic seed on Render...");
  execSync("npx tsx prisma/seed.ts", {
    stdio: "inherit",
    env: process.env,
  });
}
