# DentaFlow AI — WhatsApp Conversation State Machine

```mermaid
stateDiagram-v2
    [*] --> WELCOME: First message / "Hi" / "Hello"
    WELCOME --> SELECT_SERVICE: [Book Appointment]
    WELCOME --> PRICES_TIMINGS: [Prices & Timings]
    WELCOME --> HUMAN_HANDOFF: [Talk to Reception] / "human" / "staff"

    PRICES_TIMINGS --> SELECT_SERVICE: [Book Now]
    PRICES_TIMINGS --> HUMAN_HANDOFF: [Talk to Reception]

    SELECT_SERVICE --> SELECT_DOCTOR: Service selected (svc_<id>)
    SELECT_DOCTOR --> SELECT_DATE: Doctor or "Any Available" (doc_<id>)
    SELECT_DATE --> SELECT_SLOT: Date picked (date_<YYYY-MM-DD>)
    SELECT_SLOT --> PAIN_TRIAGE: Slot picked (slot_<ISO>)

    PAIN_TRIAGE --> PAYMENT_CHOICE: LLM extracts {has_pain, severity, location, summary}
    PAYMENT_CHOICE --> AWAITING_PAYMENT: [Pay Booking Deposit (UPI)] (10-min hold + Razorpay link)
    PAYMENT_CHOICE --> CONFIRMED: [Pay at Clinic] (atomic lock + DN-XXXX)

    AWAITING_PAYMENT --> CONFIRMED: Razorpay HMAC webhook payment_link.paid
    AWAITING_PAYMENT --> EXPIRED: BullMQ 10-min hold expiry job

    CONFIRMED --> CONFIRMED: 24h Template Reminder → Reply "1" (Confirm)
    CONFIRMED --> RESCHEDULE_SELECT_DATE: 24h Template Reminder → Reply "2" (Reschedule)
    RESCHEDULE_SELECT_DATE --> RESCHEDULE_SELECT_SLOT: New date picked (rdate_<YYYY-MM-DD>)
    RESCHEDULE_SELECT_SLOT --> CONFIRMED: Atomic $transaction (release old + lock new)

    CONFIRMED --> HUMAN_HANDOFF: Anytime escape hatch
    SELECT_SERVICE --> HUMAN_HANDOFF: Anytime escape hatch
    PAIN_TRIAGE --> HUMAN_HANDOFF: Anytime escape hatch
    HUMAN_HANDOFF --> WELCOME: Staff clicks [Resume AI]
```

## Transition Guardrails
- **Human Handoff Lock**: If `conversation.ai_paused === true`, incoming patient messages are persisted and broadcast over SSE to the reception inbox, and zero automated WhatsApp replies are emitted until staff toggles `ai_paused = false`.
- **Deterministic Booking**: The LLM is invoked *only* during `PAIN_TRIAGE` (and optional FAQ phrasing) with strict Zod validation. Slot generation, locking, pricing, and deposits are 100% deterministic.
- **Template Enforcement**: All out-of-session messages (24-hour reminders and 6-month recalls) strictly use `type: "template"` Meta WhatsApp payloads.
