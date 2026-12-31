"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { DashboardDoctor } from "@/types/dashboard";

export interface WalkInServiceOption {
  id: string;
  name: string;
}

interface WalkInBookingModalProps {
  open: boolean;
  doctors: DashboardDoctor[];
  services: WalkInServiceOption[];
  onClose: () => void;
  onCreate: (payload: {
    patientName: string;
    patientPhone: string;
    doctorId: string;
    serviceId: string;
    serviceName: string;
    slotStartIso: string;
    timeLabelIst: string;
    painNote: string;
  }) => void | Promise<{ ok: boolean; error?: string }>;
}

function defaultSlotDateTimeLocal(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function WalkInBookingModal({
  open,
  doctors,
  services,
  onClose,
  onCreate,
}: WalkInBookingModalProps) {
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("+91 ");
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [slotLocal, setSlotLocal] = useState(defaultSlotDateTimeLocal);
  const [painNote, setPainNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (doctors.length > 0 && !doctors.some((d) => d.id === doctorId)) {
      setDoctorId(doctors[0].id);
    }
  }, [doctors, doctorId]);

  useEffect(() => {
    if (services.length > 0 && !services.some((s) => s.id === serviceId)) {
      setServiceId(services[0].id);
    }
  }, [services, serviceId]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim() || saving) return;
    const chosenService = services.find((s) => s.id === serviceId) ?? services[0];
    const chosenDoctorId = doctorId || doctors[0]?.id || "";
    if (!chosenService || !chosenDoctorId) {
      setError("Add an active doctor and treatment before booking.");
      return;
    }

    const parsedDate = new Date(slotLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Choose a valid date and time.");
      return;
    }

    const timeLabelIst = parsedDate.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
    });

    setError(null);
    setSaving(true);
    try {
      const result = await onCreate({
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        doctorId: chosenDoctorId,
        serviceId: chosenService.id,
        serviceName: chosenService.name,
        slotStartIso: parsedDate.toISOString(),
        timeLabelIst,
        painNote: painNote.trim(),
      });
      if (result && !result.ok) {
        setError(result.error ?? "Could not book this slot. Check the details and try again.");
        return;
      }
      setPatientName("");
      setPainNote("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-scrim p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New walk-in booking"
        className="df-enter w-full max-w-md rounded-card bg-surface p-6 shadow-lift"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink">New walk-in booking</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-input p-1.5 text-muted hover:bg-paper-2 hover:text-ink"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3.5 text-sm">
          <div>
            <label htmlFor="walkin-name" className="mb-1 block text-xs font-medium text-ink-2">
              Patient name
            </label>
            <input
              id="walkin-name"
              name="patientName"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Rohan Sharma"
              className="df-input df-input-app"
            />
          </div>
          <div>
            <label htmlFor="walkin-phone" className="mb-1 block text-xs font-medium text-ink-2">
              WhatsApp phone
            </label>
            <input
              id="walkin-phone"
              name="patientPhone"
              type="tel"
              required
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
              className="df-input df-input-app"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="walkin-doctor" className="mb-1 block text-xs font-medium text-ink-2">
                Dentist
              </label>
              <select
                id="walkin-doctor"
                name="doctorId"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="df-input df-input-app"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="walkin-datetime" className="mb-1 block text-xs font-medium text-ink-2">
                Date and time
              </label>
              <input
                id="walkin-datetime"
                name="slotLocal"
                type="datetime-local"
                required
                value={slotLocal}
                onChange={(e) => setSlotLocal(e.target.value)}
                className="df-input df-input-app"
              />
            </div>
          </div>
          <div>
            <label htmlFor="walkin-service" className="mb-1 block text-xs font-medium text-ink-2">
              Treatment
            </label>
            <select
              id="walkin-service"
              name="serviceId"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="df-input df-input-app"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="walkin-pain" className="mb-1 block text-xs font-medium text-ink-2">
              Pain or triage note (optional)
            </label>
            <input
              id="walkin-pain"
              name="painNote"
              value={painNote}
              onChange={(e) => setPainNote(e.target.value)}
              placeholder="Severe throbbing pain, lower left molar"
              className="df-input df-input-app"
            />
          </div>

          <p
            role="alert"
            className={`min-h-[1lh] text-xs font-medium ${
              error ? "text-urgent" : "text-transparent"
            }`}
          >
            {error ?? " "}
          </p>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="df-btn df-btn-app"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="df-btn df-btn-primary df-btn-app"
            >
              {saving ? "Booking…" : "Book slot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
