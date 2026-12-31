"use client";

import React from "react";
import { Bot, CalendarCheck, IndianRupee, UserX } from "lucide-react";
import type { AnalyticsSummary } from "@/types/dashboard";

interface AnalyticsStripProps {
  data: AnalyticsSummary;
  loading?: boolean;
}

export function AnalyticsStrip({ data, loading }: AnalyticsStripProps) {
  const cards = [
    {
      label: "Bookings (Today / Month)",
      value: `${data.bookingsToday} / ${data.bookingsMonth}`,
      sub: "Live IST schedule",
      icon: CalendarCheck,
      accent: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Est. Visit Fees",
      value: `₹${data.depositsCollectedInr.toLocaleString("en-IN")}`,
      sub: "Pay at clinic (Cash / UPI)",
      icon: IndianRupee,
      accent: "text-[#146c43] bg-emerald-50",
    },
    {
      label: "No-Show Rate",
      value: `${data.noShowRatePct.toFixed(1)}%`,
      sub: "24h WhatsApp reminders active",
      icon: UserX,
      accent: "text-amber-600 bg-amber-50",
    },
    {
      label: "AI vs Human Ratio",
      value: `${data.aiHandledPct}% AI`,
      sub: `${100 - data.aiHandledPct}% reception handled`,
      icon: Bot,
      accent: "text-sky-600 bg-sky-50",
    },
  ];

  return (
    <section
      aria-label="Clinic Analytics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="motion-card rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-500">{c.label}</p>
                {loading ? (
                  <div className="mt-2 h-7 w-24 animate-pulse rounded-md bg-slate-200" />
                ) : (
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                    {c.value}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-slate-500">{c.sub}</p>
              </div>
              <div className={`rounded-xl p-2 ${c.accent}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
