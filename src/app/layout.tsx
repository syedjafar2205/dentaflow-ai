import type { Metadata } from "next";
import { DM_Mono, Instrument_Sans, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-schibsted",
  display: "swap",
});

const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DentaFlow AI: WhatsApp booking for dental clinics",
  description:
    "Patients book on WhatsApp, report pain before arrival, and pay at the clinic desk. Reception sees every chair update live with zero double bookings.",
  openGraph: {
    title: "DentaFlow AI: WhatsApp booking for dental clinics",
    description:
      "Patients pick a dentist, check real IST slots, and report pain on WhatsApp. Fees are paid in cash or UPI at reception.",
    type: "website",
    locale: "en_IN",
    siteName: "DentaFlow AI",
  },
  twitter: {
    card: "summary",
    title: "DentaFlow AI: WhatsApp booking for dental clinics",
    description:
      "WhatsApp booking, pain triage, and live chair board for multi-chair dental clinics in India.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${schibsted.variable} ${instrument.variable} ${dmMono.variable}`}
    >
      <body className="df-paper-grain font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
