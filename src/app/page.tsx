import Link from "next/link";
import { AlertTriangle, Check, Lock, MessageCircle, ShieldCheck } from "lucide-react";
import { AiReceptionistWidget } from "@/components/AiReceptionistWidget";
import { InteractiveWhatsAppDemo } from "@/components/InteractiveWhatsAppDemo";

const ROLE_MATRIX = [
  {
    role: "Super Admin",
    scope: "All clinics",
    access: "Manages clinic accounts, plans, WhatsApp credentials, and system health.",
  },
  {
    role: "Clinic Admin",
    scope: "Own clinic only",
    access: "Sets doctors, chairs, treatments, INR fees, shifts, holidays, and WhatsApp keys.",
  },
  {
    role: "Receptionist",
    scope: "Own clinic only",
    access: "Runs the chair board, WhatsApp inbox, AI takeover, walk-ins, and check-ins.",
  },
  {
    role: "Doctor",
    scope: "Own schedule only",
    access: "Reads assigned visits and pain notes. Marks patients in chair or completed.",
  },
];

const PLANS = [
  {
    name: "Single clinic",
    price: "₹4,999",
    term: "per month, up to 3 chairs",
    details: [
      "WhatsApp booking, prices, and doctor selection",
      "IST live slots with break and holiday rules",
      "Pain triage notes on the chair board",
      "24-hour template reminders and aftercare messages",
    ],
    cta: "Clinic board",
    href: "/dashboard",
    primary: false,
  },
  {
    name: "Multi-chair hospital",
    price: "₹9,999",
    term: "per month, up to 10 chairs",
    details: [
      "Everything in Single clinic",
      "Direct billing: cash or UPI at desk",
      "Two-pane inbox with AI takeover toggle",
      "6-month recall loop and encrypted keys",
    ],
    cta: "Try live demo",
    href: "#demo",
    primary: true,
  },
  {
    name: "Hospital group",
    price: "Custom",
    term: "11 or more chairs, multiple branches",
    details: [
      "Isolated tenant records per branch",
      "Dedicated Docker setup and backups",
      "WhatsApp Business template onboarding",
      "Role access across branch admins",
    ],
    cta: "Read FAQ",
    href: "#faq",
    primary: false,
  },
];

const FAQS = [
  {
    q: "Can reception pause AI and reply directly?",
    a: "Yes. Patients can tap Talk to reception or type human or staff. Automated replies stop until reception clicks Resume AI.",
  },
  {
    q: "How do you stop two patients taking the same slot?",
    a: "PostgreSQL enforces a partial unique index on (doctor_id, slot_start) for active visits. Only one request succeeds. The other gets open times.",
  },
  {
    q: "How do patients pay for their visit?",
    a: "Patients confirm on WhatsApp and pay cash or UPI at your clinic desk. No payment gateway fees or Razorpay KYC.",
  },
  {
    q: "Do reminders work outside the 24-hour window?",
    a: "Yes. Both 24-hour reminders and 6-month recalls send pre-approved Meta WhatsApp templates, never free-form text.",
  },
  {
    q: "Are clinic WhatsApp tokens stored safely?",
    a: "Yes. Tokens are encrypted at rest with AES-256-GCM before storage and are never returned in API responses.",
  },
  {
    q: "Can the AI invent prices or book slots itself?",
    a: "No. The model only parses pain notes into Zod-validated JSON and drafts FAQ replies. Fees, slots, locks, and reschedules are deterministic code.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-[100dvh] text-ink">
      {/* Navigation */}
      <header className="sticky top-0 z-sticky-nav border-b border-rule bg-paper/95">
        <div className="df-container flex h-[68px] items-center justify-between gap-4">
          <Link
            href="/"
            className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap"
          >
            DentaFlow AI
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 text-sm font-medium md:flex"
          >
            <a href="#demo" className="df-link">Demo</a>
            <a href="#how-it-works" className="df-link">How it works</a>
            <a href="#roles" className="df-link">Roles</a>
            <a href="#pricing" className="df-link">Pricing</a>
            <a href="#faq" className="df-link">FAQ</a>
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="df-link hidden text-sm font-medium sm:inline-flex"
            >
              Sign in
            </Link>
            <Link href="/dashboard" className="df-btn-nav">
              Clinic board
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Stage Hero */}
        <section className="df-hero-surface">
          <div className="df-container flex min-h-[calc(100dvh-68px)] items-center py-12 lg:py-16">
            <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
              <div className="space-y-6">
                <h1 className="text-display font-bold text-ink">
                  WhatsApp booking for dental clinics
                </h1>
                <p className="max-w-[42ch] text-lead text-ink-2">
                  Patients book in IST, share pain notes, and pay at your desk.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a href="#demo" className="df-btn df-btn-primary">
                    Try live demo
                  </a>
                  <Link href="/dashboard" className="df-btn">
                    Clinic board
                  </Link>
                </div>
              </div>

              {/* Matched WhatsApp source and Chair result on Dose plastic tray */}
              <div className="df-plastic df-plastic-mint p-4 sm:p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col justify-between rounded-card bg-surface p-5 shadow-card">
                    <p className="text-sm font-medium text-muted">
                      Patient on WhatsApp
                    </p>
                    <div className="my-5 space-y-3 text-sm">
                      <p className="rounded-input bg-paper p-3 text-ink">
                        Any pain, swelling, or bleeding right now?
                      </p>
                      <p className="ml-4 rounded-input bg-accent-soft p-3 text-ink">
                        Severe throbbing pain in my lower left tooth.
                      </p>
                    </div>
                    <p className="df-label-mono text-muted">Sample exchange</p>
                  </div>

                  <div className="flex flex-col justify-between rounded-card bg-ink p-5 text-paper shadow-card">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>Chair 1</span>
                      <span className="df-mono">16:30</span>
                    </div>
                    <div className="my-5 space-y-2.5">
                      <p className="df-label-mono text-accent-soft">
                        #DN-1042 Confirmed
                      </p>
                      <p className="font-display text-xl font-bold text-paper">
                        Root canal check
                      </p>
                      <p className="text-sm text-ink-muted">
                        Pay ₹500 at clinic desk
                      </p>
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-pill bg-urgent px-2.5 py-1 text-xs font-medium text-urgent-ink">
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        Pain: lower left
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Why clinics switch */}
        <section className="border-y border-rule bg-paper-2 py-[var(--section-gap-s)]">
          <div className="df-container grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-baseline">
            <h2 className="text-section font-bold text-ink lg:col-span-5">
              Fewer missed calls during breaks and evenings
            </h2>
            <div className="max-w-[60ch] space-y-4 text-base leading-relaxed text-ink-2 lg:col-span-7">
              <p>
                A patient with tooth pain often writes after closing or at lunch.
                Unanswered WhatsApp chats push them to the next clinic on Google Maps.
              </p>
              <p>
                DentaFlow AI replies in that same thread and reads each doctor’s IST
                shifts. It locks the slot and sends pain notes straight to reception.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Interactive WhatsApp demo */}
        <section id="demo" className="py-[var(--section-gap)]">
          <div className="df-container space-y-10">
            <div className="max-w-[54ch] space-y-3">
              <h2 className="text-section font-bold text-ink">
                Walk through one booking from message to chair
              </h2>
              <p className="text-lead text-ink-2">
                Select buttons on the left. Watch the chair card lock the time, flag
                pain, or pause AI for staff.
              </p>
            </div>
            <InteractiveWhatsAppDemo />
          </div>
        </section>

        {/* 4. Deterministic booking rules (hairline ledger rows) */}
        <section
          id="how-it-works"
          className="border-y border-rule bg-paper-2 py-[var(--section-gap-s)]"
        >
          <div className="df-container space-y-10">
            <div className="max-w-[56ch] space-y-3">
              <h2 className="text-section font-bold text-ink">
                Deterministic rules keep chairs conflict-free
              </h2>
              <p className="text-lead text-ink-2">
                AI never calculates slots or fees. PostgreSQL and Redis run every lock.
              </p>
            </div>

            <div className="divide-y divide-rule border-y border-rule">
              <div className="grid grid-cols-1 gap-3 py-7 md:grid-cols-12 md:items-baseline">
                <h3 className="text-title font-bold text-ink md:col-span-4">
                  Database slot lock
                </h3>
                <p className="max-w-[62ch] text-base leading-relaxed text-ink-2 md:col-span-8">
                  A PostgreSQL partial unique index blocks two active bookings for the
                  same doctor and start time. The second caller gets open alternatives.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 py-7 md:grid-cols-12 md:items-baseline">
                <h3 className="text-title font-bold text-ink md:col-span-4">
                  Direct clinic payment
                </h3>
                <p className="max-w-[62ch] text-base leading-relaxed text-ink-2 md:col-span-8">
                  Patients confirm right away and pay cash or UPI at reception. No gateway
                  commission or Razorpay setup needed.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 py-7 md:grid-cols-12 md:items-baseline">
                <h3 className="text-title font-bold text-ink md:col-span-4">
                  Atomic rescheduling
                </h3>
                <p className="max-w-[62ch] text-base leading-relaxed text-ink-2 md:col-span-8">
                  Moving a visit frees the old time and locks the new one inside one
                  transaction. If the new time is full, the old slot stays untouched.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Pain triage on Dose ink band */}
        <section className="bg-ink py-[var(--section-gap-s)] text-paper">
          <div className="df-container grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <h2 className="text-section font-bold text-paper">
                Pain notes reach the dentist before arrival
              </h2>
              <p className="max-w-[46ch] text-base leading-relaxed text-ink-muted">
                Patients answer one question in their own words. Zod validates severity
                and location, and severe cases show in red on the board.
              </p>
            </div>
            <div className="lg:col-span-7">
              <div className="rounded-card bg-ink-surface p-6">
                <p className="df-label-mono mb-3 text-ink-muted">
                  Validated triage record (example output)
                </p>
                <pre className="df-mono overflow-x-auto text-sm leading-relaxed text-accent-soft">
{`{
  "has_pain": true,
  "severity": "severe",
  "location": "lower left tooth",
  "summary": "Urgent: severe throbbing pain with swelling reported."
}`}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Follow-up loop */}
        <section className="py-[var(--section-gap)]">
          <div className="df-container space-y-10">
            <div className="max-w-[54ch] space-y-3">
              <h2 className="text-section font-bold text-ink">
                One booking runs the follow-up loop
              </h2>
              <p className="text-lead text-ink-2">
                Messages outside the 24-hour window always use pre-approved WhatsApp
                templates.
              </p>
            </div>

            <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <li className="space-y-3 rounded-card bg-paper-2 p-6">
                <MessageCircle
                  className="h-5 w-5 text-accent"
                  aria-hidden="true"
                />
                <p className="font-display text-lg font-bold text-ink">
                  24 hours before visit
                </p>
                <p className="text-sm leading-relaxed text-ink-2">
                  Template reminder lets patients reply 1 to confirm or 2 to move to an
                  open IST slot.
                </p>
              </li>
              <li className="space-y-3 rounded-card bg-paper-2 p-6">
                <Check className="h-5 w-5 text-accent" aria-hidden="true" />
                <p className="font-display text-lg font-bold text-ink">
                  After marking completed
                </p>
                <p className="text-sm leading-relaxed text-ink-2">
                  Sends treatment aftercare tips and your clinic’s Google Review link.
                </p>
              </li>
              <li className="space-y-3 rounded-card bg-paper-2 p-6">
                <ShieldCheck
                  className="h-5 w-5 text-accent"
                  aria-hidden="true"
                />
                <p className="font-display text-lg font-bold text-ink">
                  180 days later
                </p>
                <p className="text-sm leading-relaxed text-ink-2">
                  Recall templates invite checkup and cleaning patients back for a
                  routine visit.
                </p>
              </li>
            </ol>
          </div>
        </section>

        {/* 7. Roles table */}
        <section
          id="roles"
          className="border-y border-rule bg-paper-2 py-[var(--section-gap-s)]"
        >
          <div className="df-container space-y-8">
            <div className="max-w-[54ch] space-y-3">
              <h2 className="text-section font-bold text-ink">
                Strict separation for every role
              </h2>
              <p className="text-lead text-ink-2">
                Every table, API route, job, and live stream checks the signed-in clinic
                ID on the server.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-rule text-muted">
                    <th className="py-3.5 pr-6 font-medium whitespace-nowrap">
                      Role
                    </th>
                    <th className="py-3.5 pr-6 font-medium whitespace-nowrap">
                      Data scope
                    </th>
                    <th className="py-3.5 font-medium whitespace-nowrap">
                      Permissions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {ROLE_MATRIX.map((row) => (
                    <tr key={row.role}>
                      <td className="py-4 pr-6 font-medium text-ink">
                        {row.role}
                      </td>
                      <td className="py-4 pr-6 text-accent-deep">
                        {row.scope}
                      </td>
                      <td className="py-4 text-ink-2">{row.access}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 8. Pricing (same surface across tiers; distinguished by button) */}
        <section id="pricing" className="py-[var(--section-gap)]">
          <div className="df-container space-y-10">
            <div className="max-w-[56ch] space-y-3">
              <h2 className="text-section font-bold text-ink">
                Proposed plans by clinic size
              </h2>
              <p className="text-lead text-ink-2">
                Sample launch plans billed directly in INR. No online payment gateway
                fees.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {PLANS.map((plan) => (
                <div
                  key={plan.name}
                  className="flex flex-col rounded-card bg-surface p-7 shadow-card"
                >
                  <h3 className="text-title font-bold text-ink">
                    {plan.name}
                  </h3>
                  <p className="mt-4 font-display text-4xl font-bold text-ink tabular-nums">
                    {plan.price}
                  </p>
                  <p className="mt-1 text-sm text-muted">{plan.term}</p>

                  <ul className="my-6 flex-1 space-y-3 text-sm text-ink-2">
                    {plan.details.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={plan.href}
                    className={`df-btn w-full ${
                      plan.primary ? "df-btn-primary" : ""
                    }`}
                  >
                    {plan.cta}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 9. FAQ */}
        <section
          id="faq"
          className="border-t border-rule bg-paper-2 py-[var(--section-gap-s)]"
        >
          <div className="df-container max-w-4xl space-y-8">
            <h2 className="text-section font-bold text-ink">
              Questions clinics ask first
            </h2>
            <div className="divide-y divide-rule border-y border-rule">
              {FAQS.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-ink">
                    <span>{item.q}</span>
                    <span
                      aria-hidden="true"
                      className="text-xl text-accent transition-transform duration-150 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-ink-2">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 10. Closing band */}
        <section className="py-[var(--section-gap-s)]">
          <div className="df-container">
            <div className="flex flex-col items-start justify-between gap-6 rounded-card bg-ink px-8 py-12 text-paper md:flex-row md:items-center">
              <div className="max-w-[46ch] space-y-2">
                <h2 className="text-3xl font-bold text-paper">
                  See the chair board live
                </h2>
                <p className="text-base text-ink-muted">
                  Test walk-ins, pain alerts, and AI takeover in the clinic board
                  preview.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/dashboard" className="df-btn df-btn-primary">
                  Clinic board
                </Link>
                <a href="#demo" className="df-btn">
                  Replay demo
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule bg-surface">
        <div className="df-container flex flex-col items-start justify-between gap-4 py-8 text-sm text-muted sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>DentaFlow AI, multi-tenant dental clinic software (IST)</span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-5">
            <a href="#demo" className="df-link">Demo</a>
            <Link href="/dashboard" className="df-link">Clinic board</Link>
            <Link href="/privacy" className="df-link">Privacy</Link>
            <a href="/api/health" className="df-link">System status</a>
          </nav>
        </div>
      </footer>

      <AiReceptionistWidget />
    </div>
  );
}
