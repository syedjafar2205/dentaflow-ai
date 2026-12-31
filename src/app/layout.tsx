import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument",
});

export const metadata: Metadata = {
  title: "DentaFlow AI — WhatsApp booking and clinic board for dental practices",
  description:
    "Patients book on WhatsApp, report pain before arrival, and pay UPI deposits. Reception sees every chair update in real time with zero double bookings.",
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
