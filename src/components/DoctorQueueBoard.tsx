"use client";

import React from "react";
import { Clock, MessageCircle, Plus } from "lucide-react";
import { PainAlertBadge } from "@/components/PainAlertBadge";
import type {
  AppointmentStatus,
  DashboardAppointment,
  DashboardDoctor,
} from "@/types/dashboard";

const STATUS_META: Record<
  AppointmentStatus,
  {
    label: string;
    chipClass: string;
    next?: { status: AppointmentStatus; cta: string };
  }
> = {
  PENDING_PAYMENT: {
    label: "Hold (10m)",
    chipClass: "bg-caution-soft text-caution",
    next: { status: "CONFIRMED", cta: "Confirm" },
  },
  CONFIRMED: {
    label: "Confirmed",
    chipClass: "bg-paper-3 text-ink",
    next: { status: "IN_CHAIR", cta: "Seat in chair" },
  },
  DEPOSIT_PAID: {
    label: "Paid",
    chipClass: "bg-accent-soft text-accent-deep",
    next: { status: "IN_CHAIR", cta: "Seat in chair" },
  },
  IN_CHAIR: {
    label: "In chair",
    chipClass: "bg-accent text-accent-ink",
    next: { status: "COMPLETED", cta: "Complete visit" },
  },
  COMPLETED: {
    label: "Completed",
    chipClass: "bg-paper-2 text-muted",
  },
  NO_SHOW: {
    label: "No-show",
    chipClass: "bg-paper-2 text-muted",
  },
  CANCELLED: {
    label: "Cancelled",
    chipClass: "bg-paper-2 text-muted",
  },
  EXPIRED: {
    label: "Expired",
    chipClass: "bg-paper-2 text-muted",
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
    <section aria-label="Today’s doctor queue board" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">
            Doctor and chair board
          </h2>
          <p className="text-sm text-muted">
            Today’s IST schedule. Red labels mark urgent pain notes.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenWalkIn}
          className="df-btn df-btn-primary df-btn-app"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>New walk-in</span>
        </button>
      </div>

      {doctors.length === 0 ? (
        <div className="rounded-card bg-paper-2 p-8 text-center">
          <p className="text-sm font-medium text-ink">No active doctors yet</p>
          <p className="mt-1 text-sm text-muted">
            Add doctors to this clinic to display their daily chair queues.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {doctors.map((doctor) => {
            const docAppts = appointments
              .filter((a) => a.doctorId === doctor.id)
              .sort((a, b) => a.slotStartIso.localeCompare(b.slotStartIso));

            return (
              <div
                key={doctor.id}
                className="flex flex-col rounded-card bg-paper-2 p-4"
              >
                <header className="mb-3 flex items-baseline justify-between gap-2 border-b border-rule pb-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-ink truncate">
                      {doctor.name}
                    </h3>
                    <p className="text-xs text-muted">
                      {doctor.chairLabel}, {doctor.specialization}
                    </p>
                  </div>
                  <span className="df-label-mono shrink-0 text-muted">
                    {docAppts.length} {docAppts.length === 1 ? "visit" : "visits"}
                  </span>
                </header>

                <div className="flex-1 space-y-3">
                  {loading ? (
                    <div className="space-y-3">
                      <div className="h-24 animate-pulse rounded-card bg-paper-3 motion-reduce:animate-none" />
                      <div className="h-24 animate-pulse rounded-card bg-paper-3 motion-reduce:animate-none" />
                    </div>
                  ) : docAppts.length === 0 ? (
                    <div className="border-y border-dashed border-rule px-4 py-8 text-center text-sm text-muted">
                      No visits scheduled today.
                    </div>
                  ) : (
                    docAppts.map((appt) => {
                      const meta = STATUS_META[appt.status];
                      const isSevere = appt.triageSeverity === "SEVERE";

                      return (
                        <article
                          key={appt.id}
                          className={`cv-auto rounded-input bg-surface p-3.5 ${
                            isSevere ? "ring-2 ring-urgent" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-ink">
                              <Clock
                                className="h-3.5 w-3.5 shrink-0 text-accent"
                                aria-hidden="true"
                              />
                              <span className="df-mono font-medium">
                                {appt.timeLabelIst}
                              </span>
                              <span className="df-mono text-muted">
                                #{appt.bookingCode}
                              </span>
                            </div>
                            <span
                              className={`rounded-pill px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.chipClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>

                          <div className="mt-2.5">
                            <p className="text-sm font-medium text-ink">
                              {appt.patientName}
                            </p>
                            <p className="text-xs text-muted">
                              {appt.serviceName}, {appt.durationMins} min,{" "}
                              <span className="tabular-nums">
                                ₹{appt.priceInr}
                              </span>
                            </p>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <PainAlertBadge
                              severity={appt.triageSeverity}
                              location={appt.triageLocation}
                              summary={appt.triageSummary}
                              rawNote={appt.triageRawNote}
                            />
                            {appt.source === "WHATSAPP" && (
                              <span className="inline-flex items-center gap-1 rounded-pill bg-paper-2 px-2 py-0.5 text-xs text-ink-2">
                                <MessageCircle
                                  className="h-3 w-3 shrink-0 text-accent"
                                  aria-hidden="true"
                                />
                                WhatsApp
                              </span>
                            )}
                          </div>

                          {meta.next && (
                            <div className="mt-3 flex items-center gap-2 border-t border-rule pt-3">
                              <button
                                type="button"
                                onClick={() =>
                                  onStatusChange(appt.id, meta.next!.status)
                                }
                                className="df-btn df-btn-primary df-btn-app flex-1"
                              >
                                {meta.next.cta}
                              </button>
                              {appt.status !== "IN_CHAIR" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onStatusChange(appt.id, "NO_SHOW")
                                  }
                                  className="df-btn df-btn-app"
                                >
                                  No-show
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
      )}
    </section>
  );
}
