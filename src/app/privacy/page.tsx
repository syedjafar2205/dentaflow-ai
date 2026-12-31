import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

export const metadata = {
  title: "Privacy and data notice: DentaFlow AI",
  description:
    "How DentaFlow AI stores dental clinic accounts, patient booking messages, pain triage notes, and deletion requests.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-[100dvh] bg-paper text-ink">
      <main className="mx-auto max-w-[65ch] space-y-10 px-5 py-14 sm:px-8">
        <Link
          href="/"
          className="df-link inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to DentaFlow AI</span>
        </Link>

        <header className="space-y-3 border-b border-rule pb-6">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-accent-deep">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Privacy and data notice</span>
          </div>
          <h1 className="text-display-s font-bold text-ink">
            Privacy and clinic data
          </h1>
          <p className="text-base text-muted">
            Plain summary for patients and partner dental clinics.
          </p>
        </header>

        <section className="space-y-3 text-base leading-[1.68] text-ink-2">
          <h2 className="text-2xl font-bold text-ink">Data we store</h2>
          <ul className="list-disc space-y-2.5 pl-5">
            <li>
              <strong>Patient booking details:</strong> name, WhatsApp phone
              number, selected dentist, treatment, time (IST), and optional pain
              note shared by the patient.
            </li>
            <li>
              <strong>Conversation records:</strong> inbound and outbound
              WhatsApp messages kept so reception can pause AI and reply in
              context.
            </li>
            <li>
              <strong>Clinic configuration:</strong> doctors, chairs,
              treatments, INR fees, shift hours, holidays, and staff accounts.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-base leading-[1.68] text-ink-2">
          <h2 className="text-2xl font-bold text-ink">How it is protected</h2>
          <ul className="list-disc space-y-2.5 pl-5">
            <li>
              <strong>Strict clinic isolation:</strong> every database record,
              API route, job, and live stream checks the signed-in clinic ID on
              the server.
            </li>
            <li>
              <strong>Encryption:</strong> clinic WhatsApp access tokens are
              encrypted at rest with AES-256-GCM and never returned in API
              responses. Staff passwords use salted <code>scrypt</code> hashing.
            </li>
            <li>
              <strong>No ad sharing:</strong> patient data is never sold or used
              for third-party advertising.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-base leading-[1.68] text-ink-2">
          <h2 className="text-2xl font-bold text-ink">Deleting your data</h2>
          <p>
            Patients can ask the dental clinic directly to remove their booking
            history or phone number. Partner clinics can request full tenant
            export or deletion through their clinic administrator account.
          </p>
        </section>
      </main>
    </div>
  );
}
