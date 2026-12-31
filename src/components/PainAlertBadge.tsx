"use client";

import React, { useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import type { TriageSeverity } from "@/types/dashboard";

interface PainAlertBadgeProps {
  severity: TriageSeverity;
  location: string | null;
  summary: string | null;
  rawNote: string | null;
}

/**
 * High-contrast red/amber pain badge matching the reception board design.
 * Hover or tap reveals the exact AI-extracted summary & patient note.
 */
export function PainAlertBadge({
  severity,
  location,
  summary,
  rawNote,
}: PainAlertBadgeProps) {
  const [open, setOpen] = useState(false);

  if (severity === "NONE") return null;

  const isSevere = severity === "SEVERE";
  const label = location ? `PAIN · ${location.toUpperCase()}` : isSevere ? "SEVERE PAIN" : "MILD PAIN";

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase shadow-sm ${
          isSevere
            ? "bg-red-600 text-white ring-1 ring-red-700/40"
            : "bg-amber-500 text-white ring-1 ring-amber-600/40"
        }`}
        aria-label={`Triage alert: ${label}`}
      >
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="tooltip"
          className="animate-modal-enter absolute left-0 top-full z-40 mt-1.5 w-64 rounded-xl border border-red-200 bg-white p-3 text-left shadow-xl"
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isSevere ? "text-red-600" : "text-amber-600"
              }`}
            >
              AI Pain Triage ({severity})
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close triage note"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {summary && <p className="text-xs font-medium text-slate-800">{summary}</p>}
          {rawNote && (
            <p className="mt-1.5 rounded-lg bg-slate-50 p-2 text-[11px] italic text-slate-600">
              “{rawNote}”
            </p>
          )}
        </div>
      )}
    </div>
  );
}
