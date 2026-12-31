"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import type { TriageSeverity } from "@/types/dashboard";

interface PainAlertBadgeProps {
  severity: TriageSeverity;
  location: string | null;
  summary: string | null;
  rawNote: string | null;
}

/**
 * Pain triage badge for the chair board.
 * Tooltip opens after 850ms on hover and immediately (0ms) on focus.
 */
export function PainAlertBadge({
  severity,
  location,
  summary,
  rawNote,
}: PainAlertBadgeProps) {
  const [open, setOpen] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  if (severity === "NONE") return null;

  const isSevere = severity === "SEVERE";
  const label = location
    ? `Pain: ${location}`
    : isSevere
    ? "Severe pain"
    : "Mild pain";

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => {
        clearTimer();
        hoverTimerRef.current = setTimeout(() => setOpen(true), 850);
      }}
      onMouseLeave={() => {
        clearTimer();
        setOpen(false);
      }}
    >
      <button
        type="button"
        onFocus={() => {
          clearTimer();
          setOpen(true);
        }}
        onBlur={() => {
          clearTimer();
          setOpen(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          clearTimer();
          setOpen((v) => !v);
        }}
        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-opacity duration-150 ${
          isSevere
            ? "bg-urgent text-urgent-ink"
            : "bg-caution-soft text-caution"
        }`}
        aria-label={`Triage alert: ${label}`}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="tooltip"
          className="df-enter absolute left-0 top-full z-tooltip mt-2 w-64 rounded-card bg-surface p-3.5 text-left shadow-lift"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span
              className={`text-xs font-medium ${
                isSevere ? "text-urgent" : "text-caution"
              }`}
            >
              Pain triage ({severity.toLowerCase()})
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              className="rounded-input p-1 text-muted hover:bg-paper-2 hover:text-ink"
              aria-label="Close triage note"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {summary && <p className="text-xs font-medium text-ink">{summary}</p>}
          {rawNote && (
            <p className="mt-2 rounded-input bg-paper-2 p-2.5 text-xs text-ink-2">
              “{rawNote}”
            </p>
          )}
        </div>
      )}
    </div>
  );
}
