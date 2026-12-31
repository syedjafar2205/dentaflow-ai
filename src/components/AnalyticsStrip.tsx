"use client";

import React from "react";
import type { AnalyticsSummary } from "@/types/dashboard";

interface AnalyticsStripProps {
  data: AnalyticsSummary;
  loading?: boolean;
}

/**
 * Hairline-separated stat strip in tabular numerals.
 * Zero icon tiles, zero cards inside cards.
 */
export function AnalyticsStrip({ data, loading }: AnalyticsStripProps) {
  const stats = [
    {
      label: "Bookings today / month",
      value: `${data.bookingsToday} / ${data.bookingsMonth}`,
      sub: "Live IST schedule",
    },
    {
      label: "Estimated visit fees",
      value: `₹${data.depositsCollectedInr.toLocaleString("en-IN")}`,
      sub: "Cash or UPI at desk",
    },
    {
      label: "No-show rate",
      value: `${data.noShowRatePct.toFixed(1)}%`,
      sub: "24h reminders active",
    },
    {
      label: "AI vs staff ratio",
      value: `${data.aiHandledPct}% AI`,
      sub: `${100 - data.aiHandledPct}% handled by staff`,
    },
  ];

  return (
    <section
      aria-label="Clinic analytics"
      className="grid grid-cols-1 divide-y divide-rule border-y border-rule sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
    >
      {stats.map((s) => (
        <div
          key={s.label}
          className="flex flex-col gap-1 py-4 sm:pr-6 lg:px-6 lg:first:pl-0 lg:last:pr-0"
        >
          <p className="text-sm font-medium text-muted whitespace-nowrap">
            {s.label}
          </p>
          {loading ? (
            <div className="mt-1 h-8 w-24 animate-pulse rounded-input bg-paper-3 motion-reduce:animate-none" />
          ) : (
            <p className="font-display text-3xl font-bold leading-none text-ink tabular-nums">
              {s.value}
            </p>
          )}
          <p className="text-xs text-muted">{s.sub}</p>
        </div>
      ))}
    </section>
  );
}
