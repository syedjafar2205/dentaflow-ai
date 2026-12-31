import Link from "next/link";
import { AlertTriangle, Check, Lock, MessageCircle, ShieldCheck } from "lucide-react";
import { AiReceptionistWidget } from "@/components/AiReceptionistWidget";
import { InteractiveWhatsAppDemo } from "@/components/InteractiveWhatsAppDemo";

const ROLE_MATRIX = [
  {
    role: "Super Admin",
    scope: "All clinics",
    access: "Manages clinic accounts, plans, Meta WhatsApp credentials, and system health.",
  },
  {
    role: "Clinic Admin",
    scope: "Own clinic only",
    access: "Sets doctors, chairs, treatments, fees in ₹, shifts, holidays, and WhatsApp settings.",
  },
  {
    role: "Receptionist",
    scope: "Own clinic only",
    access: "Runs the chair board, live WhatsApp inbox, AI takeover, walk-ins, and check-ins.",
  },
  {
    role: "Doctor",
    scope: "Own schedule only",
    access: "Reads assigned visits and pain notes, marks patients In Chair or Completed.",
  },
];

const PLANS = [
  {
    name: "Single Clinic",
    price: "₹4,999",
    term: "per month · up to 3 chairs",
    details: [
      "WhatsApp booking, prices, and doctor selection",
      "IST live slot checks with break and holiday rules",
      "Pain triage notes on the chair board",
      "24-hour template reminders and aftercare messages",
    ],
    cta: "Open clinic board",
    href: "/dashboard",
    highlight: false,
  },
  {
    name: "Multi-Chair Hospital",
    price: "₹9,999",
    term: "per month · up to 10 chairs",
    details: [
      "Everything in Single Clinic",
      "Direct hospital billing — patients pay Cash or UPI at desk",
      "Two-pane live inbox with one-tap AI takeover",
      "6-month recall loop and encrypted per-clinic keys",
    ],
    cta: "Try live demo",
    href: "#demo",
    highlight: true,
  },
  {
    name: "Hospital Group",
    price: "Custom",
    term: "11+ chairs or multiple branches",
    details: [
      "Isolated tenant database records per branch",
      "Dedicated Docker deployment and backup setup",
      "Custom WhatsApp Business template onboarding",
      "Role-based access across branch admins",
    ],
    cta: "See deployment guide",
    href: "#faq",
    highlight: false,
  },
];

const FAQS = [
  {
    q: "Can a receptionist pause the AI and reply directly?",
    a: "Yes. Patients can tap Talk to reception or type words like human or staff at any point. The chat pauses automated replies immediately and stays in human mode until reception clicks Resume AI.",
  },
  {
    q: "How does DentaFlow AI prevent two patients from taking the same slot?",
    a: "PostgreSQL enforces a partial unique index on (doctor_id, slot_start) for active appointments. If two patients pick the same time together, only one succeeds and the second sees open alternative times.",
  },
  {
    q: "How do patients pay for their visit?",
    a: "Patients confirm their booking immediately on WhatsApp and pay Cash or UPI directly at your clinic desk. There are no payment gateway fees or Razorpay KYC steps.",
  },
  {
    q: "Do reminders work outside the 24-hour WhatsApp window?",
    a: "Yes. Both 24-hour reminders and 6-month dental recalls strictly send pre-approved Meta WhatsApp template messages, never free-form text.",
  },
  {
    q: "Are clinic WhatsApp tokens stored safely?",
    a: "Yes. Third-party WhatsApp credentials are encrypted at rest with AES-256-GCM before saving to PostgreSQL and are never sent back in API responses.",
  },
  {
    q: "Is the AI allowed to invent prices or book slots on its own?",
    a: "No. The language model only parses patient pain notes into validated JSON and handles FAQ phrasing. Prices, deposits, slot availability, locks, and reschedules are 100% deterministic code.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f5f7f4] text-[#111816]">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#dde3dd] bg-[#f5f7f4]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link href="/" className="whitespace-nowrap text-base font-semibold tracking-tight text-[#111816]">
            DentaFlow AI
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 text-[15px] text-[#3f4e47] md:flex">
            <a href="#demo" className="hover:text-[#111816]">Demo</a>
            <a href="#how-it-works" className="hover:text-[#111816]">How it works</a>
            <a href="#roles" className="hover:text-[#111816]">Roles</a>
            <a href="#pricing" className="hover:text-[#111816]">Pricing</a>
            <a href="#faq" className="hover:text-[#111816]">FAQ</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden whitespace-nowrap text-sm font-medium text-[#3f4e47] hover:text-[#111816] sm:inline-flex">
              Sign in
            </Link>
            <Link href="/dashboard" className="ts-button whitespace-nowrap !py-2 !px-3.5 !text-sm">
              Clinic board
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Opening Hero — Afterimage seam between WhatsApp source and Clinic Board result */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 md:pb-24 md:pt-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="text-4xl font-medium leading-[1.08] tracking-tight text-[#111816] sm:text-5xl">
                WhatsApp booking for dental clinics
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-[#46554e]">
                Patients pick a dentist, check real IST openings, and report pain on
                WhatsApp—then pay directly at your clinic desk. Your chair board updates
                the same second with no double bookings.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a href="#demo" className="ts-button">
                  Try live demo
                </a>
                <Link href="/dashboard" className="ts-button-secondary">
                  Open clinic board
                </Link>
              </div>
            </div>

            {/* Matched Source → Result preview */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#cfd6cf] bg-white shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2">
                  <div className="border-b border-[#e3e8e3] bg-[#eef2ed] p-5 sm:border-b-0 sm:border-r">
                    <p className="mb-3 text-sm font-medium text-[#37453e]">
                      Patient on WhatsApp
                    </p>
                    <div className="space-y-3 text-sm">
                      <div className="rounded-xl bg-white p-3.5 text-[#111816] shadow-sm">
                        Any pain, swelling, or bleeding right now?
                      </div>
                      <div className="ml-5 rounded-xl bg-[#d9fdd3] p-3.5 text-[#111816] shadow-sm">
                        Yes, severe throbbing pain in my lower left tooth.
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#111816] p-5 text-white">
                    <p className="mb-3 text-sm font-medium text-white/75">
                      Chair 1 · Dr. Sara Malik
                    </p>
                    <div className="rounded-xl bg-white p-4 text-[#111816]">
                      <div className="flex items-center justify-between text-sm font-medium">
                        <span>4:30 PM · #DN-1042</span>
                        <span className="text-[#146c43]">Confirmed</span>
                      </div>
                      <p className="mt-2 text-base font-semibold">Root canal check</p>
                      <p className="text-sm text-[#54635c]">Pay ₹500 at clinic desk</p>
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#b91c1c] px-2.5 py-1 text-xs font-semibold text-white">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Pain · lower left
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. First-scroll explanation */}
        <section className="border-y border-[#dde3dd] bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 py-16 sm:px-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-medium tracking-tight text-[#111816] sm:text-3xl">
                Stop losing bookings to missed calls and lunch hours
              </h2>
            </div>
            <div className="space-y-4 text-base leading-relaxed text-[#46554e] lg:col-span-7">
              <p>
                A patient with a toothache often messages after closing time or during the
                afternoon break. Leaving WhatsApp unanswered means they call the next clinic
                on Google Maps.
              </p>
              <p>
                DentaFlow AI answers immediately inside the same WhatsApp thread, checks each
                doctor&apos;s real shifts in IST, locks the slot atomically, and puts the visit
                straight onto the chair board with pain notes attached.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Full Interactive WhatsApp ↔ Reception Demo */}
        <section id="demo" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="text-3xl font-medium tracking-tight text-[#111816]">
              Walk through one booking from message to chair
            </h2>
            <p className="text-base text-[#46554e]">
              Tap the buttons on the left. Watch the chair card on the right lock the slot,
              flag pain, or pause automation when a patient asks for staff.
            </p>
          </div>

          <InteractiveWhatsAppDemo />
        </section>

        {/* 4. Double-Booking Prevention & Deposit Holds */}
        <section id="how-it-works" className="border-y border-[#dde3dd] bg-white">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <div className="mb-12 max-w-2xl space-y-2">
              <h2 className="text-3xl font-medium tracking-tight text-[#111816]">
                Deterministic booking rules keep every chair conflict-free
              </h2>
              <p className="text-base text-[#46554e]">
                AI never calculates slots or prices. PostgreSQL and Redis handle every hold,
                payment check, and reschedule.
              </p>
            </div>

            <div className="divide-y divide-[#dde3dd] border-y border-[#dde3dd]">
              <div className="grid grid-cols-1 gap-3 py-6 md:grid-cols-12 md:items-baseline">
                <h3 className="text-lg font-medium text-[#111816] md:col-span-4">
                  Database slot lock
                </h3>
                <p className="text-sm leading-relaxed text-[#46554e] md:col-span-8">
                  A PostgreSQL partial unique index blocks two active bookings for the same
                  doctor and start time. The second caller receives open alternative slots.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 py-6 md:grid-cols-12 md:items-baseline">
                <h3 className="text-lg font-medium text-[#111816] md:col-span-4">
                  Direct clinic payment
                </h3>
                <p className="text-sm leading-relaxed text-[#46554e] md:col-span-8">
                  Patients confirm instantly and pay Cash or UPI directly at reception. No
                  Razorpay setup, KYC delay, or gateway commission needed.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 py-6 md:grid-cols-12 md:items-baseline">
                <h3 className="text-lg font-medium text-[#111816] md:col-span-4">
                  Atomic rescheduling
                </h3>
                <p className="text-sm leading-relaxed text-[#46554e] md:col-span-8">
                  Moving a booking frees the old time and locks the new time in one database
                  transaction. If the new time is taken, the original booking stays intact.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Structured Pain Triage */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <h2 className="text-3xl font-medium tracking-tight text-[#111816]">
                Pain notes reach the dentist before the patient sits down
              </h2>
              <p className="text-base leading-relaxed text-[#46554e]">
                During booking, patients answer one plain question in their own words.
                DentaFlow AI validates the extracted severity and location with Zod and flags
                severe cases in red on the clinic board.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-[#cfd6cf] bg-[#111816] p-6 text-sm text-white">
                <p className="mb-3 text-xs text-white/60">
                  Validated triage record (example output)
                </p>
                <pre className="overflow-x-auto text-xs leading-relaxed text-emerald-200 sm:text-sm">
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

        {/* 6. Reminders, Aftercare & 6-Month Recalls */}
        <section className="border-y border-[#dde3dd] bg-white">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <div className="mb-10 max-w-2xl space-y-2">
              <h2 className="text-3xl font-medium tracking-tight text-[#111816]">
                One booking triggers the whole follow-up loop
              </h2>
              <p className="text-base text-[#46554e]">
                Scheduled BullMQ jobs send pre-approved Meta WhatsApp templates for every
                message outside the 24-hour chat window.
              </p>
            </div>

            <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <li className="rounded-xl border border-[#e0e5e0] bg-[#f8faf7] p-5 space-y-2">
                <MessageCircle className="h-5 w-5 text-[#146c43]" />
                <p className="text-base font-medium text-[#111816]">24 hours before visit</p>
                <p className="text-sm text-[#46554e]">
                  Template reminder asks patients to reply 1 to confirm or 2 to reschedule
                  into another open IST slot.
                </p>
              </li>
              <li className="rounded-xl border border-[#e0e5e0] bg-[#f8faf7] p-5 space-y-2">
                <Check className="h-5 w-5 text-[#146c43]" />
                <p className="text-base font-medium text-[#111816]">After marking Completed</p>
                <p className="text-sm text-[#46554e]">
                  Sends treatment-specific aftercare instructions along with the clinic&apos;s
                  Google Review link.
                </p>
              </li>
              <li className="rounded-xl border border-[#e0e5e0] bg-[#f8faf7] p-5 space-y-2">
                <ShieldCheck className="h-5 w-5 text-[#146c43]" />
                <p className="text-base font-medium text-[#111816]">180 days later</p>
                <p className="text-sm text-[#46554e]">
                  Eligible checkups and cleanings receive a WhatsApp recall template inviting
                  the patient to book their next visit.
                </p>
              </li>
            </ol>
          </div>
        </section>

        {/* 7. Role Access & Multi-Tenant Isolation */}
        <section id="roles" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="text-3xl font-medium tracking-tight text-[#111816]">
              Strict separation for every clinic and staff role
            </h2>
            <p className="text-base text-[#46554e]">
              Every table, API route, background job, and live event stream checks the
              signed-in clinic ID on the server.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#cfd6cf] bg-white">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e3e8e3] bg-[#f7faf7] text-[#3f4e47]">
                  <th className="px-5 py-3.5 font-medium">Role</th>
                  <th className="px-5 py-3.5 font-medium">Data scope</th>
                  <th className="px-5 py-3.5 font-medium">What they can do</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1ee]">
                {ROLE_MATRIX.map((row) => (
                  <tr key={row.role}>
                    <td className="px-5 py-4 font-medium text-[#111816]">{row.role}</td>
                    <td className="px-5 py-4 text-[#146c43]">{row.scope}</td>
                    <td className="px-5 py-4 text-[#46554e]">{row.access}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 8. Pricing & Deployment (clearly labeled sample plans) */}
        <section id="pricing" className="border-y border-[#dde3dd] bg-white">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <div className="mb-10 max-w-2xl space-y-2">
              <h2 className="text-3xl font-medium tracking-tight text-[#111816]">
                Proposed pricing by clinic size
              </h2>
              <p className="text-base text-[#46554e]">
                Sample launch plans billed directly to hospitals in INR—no online payment
                gateway fees. Meta WhatsApp charges are billed by Meta when applicable.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {PLANS.map((plan) => (
                <div
                  key={plan.name}
                  className={`flex flex-col rounded-2xl border p-6 ${
                    plan.highlight
                      ? "border-[#146c43] bg-[#f4f9f5]"
                      : "border-[#d7ddd7] bg-white"
                  }`}
                >
                  <h3 className="text-lg font-medium text-[#111816]">{plan.name}</h3>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-[#111816]">
                    {plan.price}
                  </p>
                  <p className="mt-1 text-xs text-[#54635c]">{plan.term}</p>

                  <ul className="my-6 flex-1 space-y-2.5 text-sm text-[#37453e]">
                    {plan.details.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#146c43]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={plan.href}
                    className={plan.highlight ? "ts-button w-full" : "ts-button-secondary w-full"}
                  >
                    {plan.cta}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 9. FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-5 py-20 sm:px-8">
          <h2 className="mb-8 text-3xl font-medium tracking-tight text-[#111816]">
            Questions clinics ask before going live
          </h2>
          <div className="divide-y divide-[#d7ddd7] border-y border-[#d7ddd7]">
            {FAQS.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-[#111816]">
                  <span>{item.q}</span>
                  <span className="text-xl text-[#146c43] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#46554e]">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* 10. Closing CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#111816] px-8 py-12 text-white md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">
                Ready to see the chair board in action?
              </h2>
              <p className="text-sm leading-relaxed text-white/70 sm:text-base">
                Open the reception board preview to test walk-ins, pain badges, and the
                WhatsApp takeover toggle.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard" className="ts-button">
                Open clinic board
              </Link>
              <a
                href="#demo"
                className="inline-flex items-center justify-center rounded-[10px] border border-white/25 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
              >
                Replay demo
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dde3dd] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-8 text-sm text-[#54635c] sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#146c43]" />
            <span>DentaFlow AI · Multi-tenant dental clinic automation · IST</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#demo" className="hover:text-[#111816]">Demo</a>
            <Link href="/dashboard" className="hover:text-[#111816]">Clinic board</Link>
            <Link href="/privacy" className="hover:text-[#111816]">Privacy</Link>
            <a href="/api/health" className="hover:text-[#111816]">System status</a>
          </div>
        </div>
      </footer>
      <AiReceptionistWidget />
    </div>
  );
}
