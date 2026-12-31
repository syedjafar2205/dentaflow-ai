import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

export const metadata = {
  title: "Privacy & Data Notice — DentaFlow AI",
  description:
    "How DentaFlow AI handles dental clinic accounts, patient booking messages, pain triage notes, and data deletion requests.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#f5f7f4] text-[#111816]">
      <main className="mx-auto max-w-3xl space-y-8 px-5 py-14 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3f4e47] hover:text-[#111816]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to DentaFlow AI
        </Link>

        <header className="space-y-2 border-b border-[#dde3dd] pb-6">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-[#146c43]">
            <Lock className="h-4 w-4" />
            <span>Privacy &amp; Data Notice</span>
          </div>
          <h1 className="text-3xl font-medium tracking-tight text-[#111816]">
            What DentaFlow AI keeps and how it stays protected
          </h1>
          <p className="text-sm text-[#54635c]">
            Written in plain language for patients and partner dental clinics.
          </p>
        </header>

        <section className="space-y-3 text-base leading-relaxed text-[#37453e]">
          <h2 className="text-xl font-medium text-[#111816]">Data we store</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm sm:text-base">
            <li>
              <strong>Patient booking details:</strong> name, WhatsApp phone number,
              selected dentist, treatment, appointment time (IST), and optional pain
              triage note shared by the patient.
            </li>
            <li>
              <strong>Conversation records:</strong> inbound and outbound WhatsApp
              messages needed so reception can pause AI and reply in context.
            </li>
            <li>
              <strong>Clinic configuration:</strong> doctors, chairs, treatments, fees in
              INR, shift hours, holidays, and staff accounts.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-base leading-relaxed text-[#37453e]">
          <h2 className="text-xl font-medium text-[#111816]">How it is protected</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm sm:text-base">
            <li>
              <strong>Strict clinic isolation:</strong> every database record, API route,
              background job, and live stream checks the signed-in clinic ID on the server.
            </li>
            <li>
              <strong>Encryption:</strong> clinic WhatsApp access tokens are encrypted at
              rest with AES-256-GCM and are never returned in API responses. Staff passwords
              use salted <code>scrypt</code> hashing.
            </li>
            <li>
              <strong>No ad sharing:</strong> patient data is never sold or used for
              third-party advertising.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-base leading-relaxed text-[#37453e]">
          <h2 className="text-xl font-medium text-[#111816]">Deleting your data</h2>
          <p className="text-sm sm:text-base">
            Patients can ask the dental clinic directly to remove their booking history or
            phone number. Partner clinics can request full tenant export or deletion through
            their clinic administrator account.
          </p>
        </section>
      </main>
    </div>
  );
}
