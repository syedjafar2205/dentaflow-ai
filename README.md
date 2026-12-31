# DentaFlow AI

Multi-tenant WhatsApp-native AI receptionist, appointment booking, UPI deposit collection, and patient retention SaaS platform for dental hospitals and multi-chair clinics in India.

## Quick Start

```bash
# 1. Start PostgreSQL 16 + Redis 7
docker compose up -d

# 2. Configure environment variables
cp .env.example .env

# 3. Install dependencies
npm install

# 4. Generate Prisma client & apply migrations (including partial unique index)
npm run db:generate
npm run db:migrate

# 5. Run development server (Terminal 1) and BullMQ worker (Terminal 2)
npm run dev
npm run worker

# 6. Run typecheck & automated Vitest QA suite
npm run typecheck
npm test
```

## Database Migration Note
The initial migration at `prisma/migrations/20261231000000_init/migration.sql` creates all 13 tenant-scoped tables and adds a PostgreSQL **partial unique index** on `appointments(doctor_id, slot_start)`:

```sql
CREATE UNIQUE INDEX "appointments_active_doctor_slot_uidx"
  ON "appointments" ("doctor_id", "slot_start")
  WHERE "status" IN ('PENDING_PAYMENT', 'CONFIRMED', 'DEPOSIT_PAID', 'IN_CHAIR');
```

This guarantees zero double-bookings at the storage engine level while allowing cancelled, expired, completed, and no-show slots to be rebooked immediately.

## Architecture Docs
- [Conversation State Machine](./docs/STATE_MACHINE.md)
