"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import type { DashboardDoctor } from "@/types/dashboard";

interface WalkInBookingModalProps {
  open: boolean;
  doctors: DashboardDoctor[];
  onClose: () => void;
  onCreate: (payload: {
    patientName: string;
    patientPhone: string;
    doctorId: string;
    serviceName: string;
    timeLabelIst: string;
    painNote: string;
  }) => void | Promise<{ ok: boolean; error?: string }>;
}

const SERVICES = [
  "Checkup + Cleaning",
  "Teeth Whitening",
  "Dental Filling",
  "Root Canal",
  "Braces Consultation",
  "Dental Implant",
];

export function WalkInBookingModal({
  open,
  doctors,
  onClose,
  onCreate,
}: WalkInBookingModalProps) {
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("+91 ");
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [serviceName, setServiceName] = useState(SERVICES[0]);
  const [timeLabelIst, setTimeLabelIst] = useState("5:00 PM");
  const [painNote, setPainNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim() || saving) return;
    setError(null);
    setSaving(true);
    try {
      const result = await onCreate({
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        doctorId: doctorId || doctors[0]?.id || "",
        serviceName,
        timeLabelIst,
        painNote: painNote.trim(),
      });
      if (result && !result.ok) {
        setError(result.error ?? "Could not book walk-in slot. Check details and try again.");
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New Walk-In Booking"
        className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Quick Walk-In Booking</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Patient Name</label>
            <input
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="e.g. Rohan Sharma"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">WhatsApp Phone</label>
            <input
              required
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Dentist</label>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Time (IST)</label>
              <input
                value={timeLabelIst}
                onChange={(e) => setTimeLabelIst(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Treatment</label>
            <select
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
            >
              {SERVICES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              Pain / Triage Note (optional)
            </label>
            <input
              value={painNote}
              onChange={(e) => setPainNote(e.target.value)}
              placeholder="e.g. Severe throbbing pain lower left molar"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#146c43] px-4 py-2 font-semibold text-white hover:bg-[#0f5635]"
            >
              {saving ? "Booking..." : "Book Slot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
