import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument",
});

export const metadata: Metadata = {
  title: "DentaFlow AI — WhatsApp booking for dental clinics",
  description:
    "Patients book on WhatsApp, report pain before arrival, and pay at the clinic desk. Reception sees every chair update live with zero double bookings.",
  openGraph: {
    title: "DentaFlow AI — WhatsApp booking for dental clinics",
    description:
      "Patients pick a dentist, check real IST slots, and report pain on WhatsApp—then pay Cash or UPI at reception.",
    type: "website",
    locale: "en_IN",
    siteName: "DentaFlow AI",
  },
  twitter: {
    card: "summary",
    title: "DentaFlow AI — WhatsApp booking for dental clinics",
    description:
      "WhatsApp booking, pain triage, and live chair board for multi-chair dental clinics in India.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={instrumentSans.variable}>
      <body className="font-sans antialiased bg-[#f5f7f4] text-[#111816] selection:bg-[#146c43]/15 selection:text-[#111816]">
        {children}
      </body>
    </html>
  );
}
