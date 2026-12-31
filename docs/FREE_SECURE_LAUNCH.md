# DentaFlow AI — Free & Secure Launch Guide (₹0/month to start)

## 1. Free Infrastructure Stack
| Layer | Free Service | Security Built In |
| :--- | :--- | :--- |
| **Web & API** | Render Free / Vercel Hobby | Automatic HTTPS, HSTS, `X-Frame-Options: DENY`, `nosniff` |
| **PostgreSQL** | Neon Free Tier (or Supabase Free) | TLS enforced, partial unique index prevents double bookings |
| **Redis / Queues** | Upstash Redis Free Tier (`rediss://`) | TLS enforced, per-clinic job isolation |
| **WhatsApp API** | Meta Cloud API (Free test number + 1,000 free service chats/mo) | `X-Hub-Signature-256` HMAC verification + idempotency |
| **Payments** | Pay at clinic (Cash / desk UPI) — no payment gateway fees or KYC | Direct hospital settlement |
| **AI Receptionist** | Works offline at ₹0 with built-in deterministic fallback; plug in OpenAI key anytime | Strict Zod schema validation, zero hallucinated prices/slots |

## 2. Generate Fresh Secrets Locally (One Command)
```bash
chmod +x scripts/setup-local.sh
./scripts/setup-local.sh
```
This creates `.env` with `chmod 600` and generates cryptographically random:
- `ENCRYPTION_KEY` (64 hex chars = 256-bit AES-GCM key for encrypting WhatsApp/Razorpay secrets at rest)
- `SESSION_SECRET` (384-bit signing key for `HttpOnly` session cookies)
- `META_VERIFY_TOKEN` (webhook handshake token)

## 3. Initialize Database & Seed Admin Account
```bash
npx prisma migrate deploy
npx tsx prisma/seed.ts
```
If `SEED_ADMIN_PASSWORD` is not set, `seed.ts` generates a strong random password and prints it **once** in your terminal (never stored in code or git).

## 4. Connect Free External Accounts (10 minutes total)
1. **Neon** (neon.tech): Create free Postgres project → copy `DATABASE_URL` (`?sslmode=require`).
2. **Upstash** (upstash.com): Create free Redis DB → copy `REDIS_URL` (`rediss://...`).
3. **Meta Developers** (developers.facebook.com): Create WhatsApp Business App → copy `META_APP_SECRET`, Phone Number ID, and set Webhook URL to `https://<your-domain>/api/webhooks/whatsapp` using your generated `META_VERIFY_TOKEN`.
4. **Deploy**: Connect your GitHub repo to Render (`render.yaml`) or Vercel, paste the env vars, and verify `https://<your-domain>/api/health` returns `{"ok":true}`.

## 5. Security Checklist Already Enforced in Code
- [x] Strict server-side RBAC & tenant isolation (`clinic_id` never trusted from client)
- [x] `scrypt` password hashing with random salt + timing-safe compare
- [x] `HttpOnly`, `SameSite=Lax`, `Secure` session cookies
- [x] AES-256-GCM encryption for third-party tokens at rest
- [x] Constant-time HMAC verification on Meta & Razorpay webhooks
- [x] Webhook idempotency via `webhook_events` unique constraint
- [x] Rate limiting on login, webhooks, and AI receptionist endpoints
- [x] Security headers (`HSTS`, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`)
