# DentaFlow AI — n8n Automation Pack (WhatsApp Alerts)

Ready-to-import n8n workflows for scheduled operations, urgent WhatsApp pain alerts, daily clinic digests, and Google Sheets accounting backup.

Live n8n server: **`https://dentaflow-ops.duckdns.org`** (n8n `3.7.9`, `Asia/Kolkata`, AWS Mumbai)

## 1. Clear Responsibility Boundary

DentaFlow AI uses a direct **pay-at-clinic** model (cash or clinic desk UPI, zero payment gateway fees). n8n handles background ops only — it never duplicates slot locking.

| Layer | Responsibility |
| --- | --- |
| **DentaFlow AI (Next.js + Neon + Redis)** | Meta WhatsApp webhook HMAC verification, deterministic IST slot calculation and locking, partial unique index double-book protection, rescheduling, AI pain triage, human handoff, and live chair board. |
| **n8n (this pack)** | Pinging `/api/cron/reminders` every 14 min (24h reminders, 6-month recalls, Render Free keep-alive), 5-min severe pain WhatsApp escalation alerts, 8:00 AM IST clinic WhatsApp briefing, nightly Google Sheets backup, and failure alerts. |

---

## 2. Included Workflows

| File | Schedule / Trigger | What It Does |
| --- | --- | --- |
| [00-error-alert-handler.json](workflows/00-error-alert-handler.json) | `Error Trigger` | Sends a **WhatsApp** alert with the workflow name, failed node, error message, and execution link when any workflow fails after 3 retries. Pre-wired as the Error Workflow on `01`–`04`. |
| [01-reminder-runner-keepalive.json](workflows/01-reminder-runner-keepalive.json) | Every 14 min | Calls `GET https://dentaflow-web-9p49.onrender.com/api/cron/reminders` with `CRON_SECRET` Bearer auth and fails loudly if `{ "ok": true }` is missing. |
| [02-severe-pain-escalation.json](workflows/02-severe-pain-escalation.json) | Every 5 min | Checks Postgres for new `SEVERE` pain bookings from the last 15 minutes, deduplicates across runs by appointment ID, and sends an urgent **WhatsApp** alert once per booking. |
| [03-daily-morning-briefing.json](workflows/03-daily-morning-briefing.json) | Daily 8:00 AM IST | Aggregates today's IST visits, confirmed count, severe pain flags, and estimated pay-at-clinic fees (INR) per active clinic and sends a **WhatsApp** digest. |
| [04-nightly-google-sheets-sync.json](workflows/04-nightly-google-sheets-sync.json) | Daily 10:00 PM IST | Reads today's IST appointments from Postgres and appends rows to your `Appointments` tab in Google Sheets for accounting backup. |

---

## 3. Create the 4 Credentials in n8n UI

No secrets or fake credential IDs are stored in the workflow JSONs. Create these credentials once under **Credentials → Add Credential**:

1. **Header Auth — DentaFlow Cron** (for Workflow `01`)
   - Name: `Authorization`
   - Value: `Bearer <YOUR_CRON_SECRET>` (must match `CRON_SECRET` on Render)
2. **Header Auth — Meta WhatsApp** (for Workflows `00`, `02`, `03`)
   - Name: `Authorization`
   - Value: `Bearer <YOUR_META_WA_ACCESS_TOKEN>` (same token from Meta Developers → WhatsApp → API Setup)
3. **Postgres — Neon DB** (for Workflows `02`, `03`, `04`)
   - Copy **Host**, **Database**, **User**, and **Password** from your Neon console
   - Port: `5432`
   - SSL: **Require**
4. **Google Sheets OAuth2 API** *(optional — only for Workflow `04`)*
   - Connect your Google account
   - Create a spreadsheet with a tab named **`Appointments`** and paste these exact headers into **row 1**:
     ```
     date_ist | booking_code | clinic_name | doctor_name | patient_name | patient_phone | service_name | slot_time_ist | status | price_inr | payment_method | source | triage_severity
     ```
   - Do **not** place spreadsheet formulas inside auto-appended columns (use a separate summary tab if needed).

---

## 4. Wire & Activate

If your workflows are already imported onto `https://dentaflow-ops.duckdns.org`, just:

1. In Workflows `00`, `02`, and `03`, open the **WhatsApp** HTTP Request node:
   - Pick **Header Auth — Meta WhatsApp** in the credential dropdown.
   - Replace `REPLACE_WITH_WA_PHONE_NUMBER_ID` in the URL with your Meta Phone Number ID.
   - Replace `REPLACE_WITH_OWNER_WHATSAPP_91XXXXXXXXXX` in the JSON body with your WhatsApp number (digits only, with `91` country code, e.g. `919876543210`).
2. In Workflow `01`, open **Trigger DentaFlow Cron** and pick **Header Auth — DentaFlow Cron**.
3. In Workflows `02`, `03`, and `04`, open the **Postgres** node and pick **Postgres — Neon DB**.
4. In Workflow `04`, pick **Google Sheets OAuth2 API** and replace `REPLACE_WITH_SPREADSHEET_ID` with your Google Sheet ID.
5. Activate **`00` first**, test **`01`–`04`** once (inspect actual outputs — JS expression errors inside `{{ }}` evaluate to `null` instead of failing the node), then toggle them **Active**.

> **Meta WhatsApp 24-hour window rule:** Free-form `type: "text"` messages only deliver if the recipient messaged your WhatsApp Business number in the last 24 hours. While testing, send `"hi"` to your business number once a day. For guaranteed 24/7 out-of-window alerts (like the 8:00 AM briefing or overnight severe-pain alerts), switch the body to an approved Meta template (`"type": "template"`).
>
> **Error-channel tip:** If Meta Cloud API itself goes down, swap the WhatsApp node in Workflow `00` for **Gmail / SMTP Email** so failure alerts arrive on a separate channel.

---

## 5. Optional Local Runner

To test locally instead of using the AWS server:

```bash
docker compose -f docker-compose.n8n.yml up -d
```

Open `http://127.0.0.1:5678` and import the 5 JSON files from `n8n/workflows/`.
