"use client";

import React from "react";
import { Clock, Plus, MessageCircle } from "lucide-react";
import { PainAlertBadge } from "@/components/PainAlertBadge";
import type {
  AppointmentStatus,
  DashboardAppointment,
  DashboardDoctor,
} from "@/types/dashboard";

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; chipClass: string; next?: { status: AppointmentStatus; cta: string } }
> = {
  PENDING_PAYMENT: {
    label: "Hold (10m)",
    chipClass: "bg-amber-50 text-amber-700 border-amber-200",
    next: { status: "CONFIRMED", cta: "Confirm" },
  },
  CONFIRMED: {
    label: "Confirmed",
    chipClass: "bg-sky-50 text-sky-700 border-sky-200",
    next: { status: "IN_CHAIR", cta: "Seat in Chair" },
  },
  DEPOSIT_PAID: {
    label: "Deposit Paid",
    chipClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    next: { status: "IN_CHAIR", cta: "Seat in Chair" },
  },
  IN_CHAIR: {
    label: "In Chair",
    chipClass: "bg-violet-50 text-violet-700 border-violet-200",
    next: { status: "COMPLETED", cta: "Complete + Aftercare" },
  },
  COMPLETED: {
    label: "Completed",
    chipClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  NO_SHOW: {
    label: "No-Show",
    chipClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  CANCELLED: {
    label: "Cancelled",
    chipClass: "bg-slate-100 text-slate-500 border-slate-200",
  },
  EXPIRED: {
    label: "Expired",
    chipClass: "bg-slate-100 text-slate-500 border-slate-200",
  },
};

interface DoctorQueueBoardProps {
  doctors: DashboardDoctor[];
  appointments: DashboardAppointment[];
  onStatusChange: (appointmentId: string, nextStatus: AppointmentStatus) => void;
  onOpenWalkIn: () => void;
  loading?: boolean;
}

export function DoctorQueueBoard({
  doctors,
  appointments,
  onStatusChange,
  onOpenWalkIn,
  loading,
}: DoctorQueueBoardProps) {
  return (
    <section aria-label="Today's Doctor Queue Board" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Today&apos;s Doctor &amp; Chair Board
          </h2>
          <p className="text-xs text-slate-500">
            Real-time IST schedule · Red badges highlight AI-detected pain or swelling
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenWalkIn}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#146c43] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0f5635] active:scale-[0.99]"
        >
          <Plus className="h-4 w-4" />
          New Walk-In
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {doctors.map((doctor) => {
          const docAppts = appointments
            .filter((a) => a.doctorId === doctor.id)
            .sort((a, b) => a.slotStartIso.localeCompare(b.slotStartIso));

          return (
            <div
              key={doctor.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{doctor.name}</h3>
                  <p className="text-[11px] text-slate-500">
                    {doctor.chairLabel} · {doctor.specialization}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {docAppts.length} visits
                </span>
              </header>

              <div className="flex-1 space-y-2.5 p-3">
                {loading ? (
                  <div className="space-y-2.5">
                    <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ) : docAppts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                    No appointments scheduled today
                  </div>
                ) : (
                  docAppts.map((appt) => {
                    const meta = STATUS_META[appt.status];
                    const isSevere = appt.triageSeverity === "SEVERE";

                    return (
                      <article
                        key={appt.id}
                        className={`cv-auto motion-card rounded-xl border p-3 ${
                          isSevere
                            ? "border-red-300 bg-red-50/30"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                            <Clock className="h-3.5 w-3.5 text-emerald-600" />
                            <span>{appt.timeLabelIst}</span>
                            <span className="font-mono text-[10px] font-semibold text-slate-400">
                              #{appt.bookingCode}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.chipClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="mt-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {appt.patientName}
                          </p>
                          <p className="text-xs text-slate-600">
                            {appt.serviceName} · {appt.durationMins} min · ₹{appt.priceInr}
                          </p>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <PainAlertBadge
                            severity={appt.triageSeverity}
                            location={appt.triageLocation}
                            summary={appt.triageSummary}
                            rawNote={appt.triageRawNote}
                          />
                          {appt.source === "WHATSAPP" && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                              <MessageCircle className="h-2.5 w-2.5" />
                              WhatsApp
                            </span>
                          )}
                        </div>

                        {meta.next && (
                          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5">
                            <button
                              type="button"
                              onClick={() => onStatusChange(appt.id, meta.next!.status)}
                              className="flex-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                            >
                              {meta.next.cta}
                            </button>
                            {appt.status !== "IN_CHAIR" && (
                              <button
                                type="button"
                                onClick={() => onStatusChange(appt.id, "NO_SHOW")}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                              >
                                No-Show
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
