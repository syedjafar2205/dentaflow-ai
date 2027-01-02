"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Check, X } from "lucide-react";

interface DoctorRow {
  id: string;
  name: string;
  qualification: string;
  specialization: string;
  chairLabel: string | null;
  rating: number;
  schedules?: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    breakStart: string | null;
    breakEnd: string | null;
    isActive: boolean;
  }>;
}

interface ServiceRow {
  id: string;
  name: string;
  durationMins: number;
  priceInr: number;
  aftercareText: string | null;
  isRecallEligible: boolean;
}

interface ClinicSetupManagerProps {
  liveMode: boolean;
  clinicIdQuery: string;
  onCatalogChanged: () => Promise<void>;
}

export function ClinicSetupManager({
  liveMode,
  clinicIdQuery,
  onCatalogChanged,
}: ClinicSetupManagerProps) {
  const [doctors, setDoctors] = useState<DoctorRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newDoc, setNewDoc] = useState({
    name: "",
    qualification: "MDS",
    specialization: "General Dentistry",
    chairLabel: "",
    startTime: "09:30",
    endTime: "20:30",
    breakStart: "13:30",
    breakEnd: "14:30",
    sundayOpen: true,
  });
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editDoc, setEditDoc] = useState({
    name: "",
    qualification: "",
    specialization: "",
    chairLabel: "",
  });

  const [newSvc, setNewSvc] = useState({
    name: "",
    durationMins: 30,
    priceInr: 500,
    aftercareText: "",
    isRecallEligible: false,
  });
  const [editingSvcId, setEditingSvcId] = useState<string | null>(null);
  const [editSvc, setEditSvc] = useState({
    name: "",
    durationMins: 30,
    priceInr: 500,
    aftercareText: "",
    isRecallEligible: false,
  });

  const loadData = useCallback(async () => {
    if (!liveMode) return;
    setLoading(true);
    try {
      const [docRes, svcRes] = await Promise.all([
        fetch(`/api/clinics/doctors${clinicIdQuery}`),
        fetch(`/api/clinics/services${clinicIdQuery}`),
      ]);
      if (docRes.ok) {
        const data = (await docRes.json()) as { doctors?: DoctorRow[] };
        setDoctors(data.doctors ?? []);
      }
      if (svcRes.ok) {
        const data = (await svcRes.json()) as { services?: ServiceRow[] };
        setServices(data.services ?? []);
      }
    } catch {
      setError("Could not load doctors and services.");
    } finally {
      setLoading(false);
    }
  }, [liveMode, clinicIdQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!liveMode) {
    return (
      <section className="rounded-card bg-surface p-6 shadow-card">
        <h2 className="text-xl font-bold text-ink">Doctors, chairs &amp; services</h2>
        <p className="mt-1 text-sm text-muted">
          Sign in with a Doctor or Hospital Admin account to manage doctors and services.
        </p>
      </section>
    );
  }

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/clinics/doctors${clinicIdQuery}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newDoc.name,
        qualification: newDoc.qualification,
        specialization: newDoc.specialization,
        chairLabel: newDoc.chairLabel || null,
        startTime: newDoc.startTime,
        endTime: newDoc.endTime,
        breakStart: newDoc.breakStart || null,
        breakEnd: newDoc.breakEnd || null,
        sundayOpen: newDoc.sundayOpen,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Could not add doctor.");
      return;
    }
    setNewDoc({
      name: "",
      qualification: "MDS",
      specialization: "General Dentistry",
      chairLabel: "",
      startTime: "09:30",
      endTime: "20:30",
      breakStart: "13:30",
      breakEnd: "14:30",
      sundayOpen: true,
    });
    setNotice("Doctor added. Doctor board and WhatsApp slots updated.");
    await loadData();
    await onCatalogChanged();
  };

  const handleSaveDoctor = async (id: string) => {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/clinics/doctors/${id}${clinicIdQuery}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editDoc.name,
        qualification: editDoc.qualification,
        specialization: editDoc.specialization,
        chairLabel: editDoc.chairLabel || null,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Could not update doctor.");
      return;
    }
    setEditingDocId(null);
    setNotice("Doctor updated.");
    await loadData();
    await onCatalogChanged();
  };

  const handleRemoveDoctor = async (id: string, name: string) => {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/clinics/doctors/${id}${clinicIdQuery}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setError(data.error ?? "Could not remove doctor.");
      return;
    }
    setNotice(`Removed ${name} from active board.`);
    await loadData();
    await onCatalogChanged();
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/clinics/services${clinicIdQuery}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newSvc.name,
        durationMins: Number(newSvc.durationMins),
        priceInr: Number(newSvc.priceInr),
        aftercareText: newSvc.aftercareText || null,
        isRecallEligible: newSvc.isRecallEligible,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Could not add service.");
      return;
    }
    setNewSvc({
      name: "",
      durationMins: 30,
      priceInr: 500,
      aftercareText: "",
      isRecallEligible: false,
    });
    setNotice("Service added. WhatsApp prices updated immediately.");
    await loadData();
    await onCatalogChanged();
  };

  const handleSaveService = async (id: string) => {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/clinics/services/${id}${clinicIdQuery}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editSvc.name,
        durationMins: Number(editSvc.durationMins),
        priceInr: Number(editSvc.priceInr),
        aftercareText: editSvc.aftercareText || null,
        isRecallEligible: editSvc.isRecallEligible,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Could not update service.");
      return;
    }
    setEditingSvcId(null);
    setNotice("Service updated.");
    await loadData();
    await onCatalogChanged();
  };

  const handleRemoveService = async (id: string, name: string) => {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/clinics/services/${id}${clinicIdQuery}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setError(data.error ?? "Could not remove service.");
      return;
    }
    setNotice(`Removed ${name} from active menu.`);
    await loadData();
    await onCatalogChanged();
  };

  return (
    <div className="space-y-6">
      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-card px-4 py-3 text-sm font-medium ${
            error ? "bg-urgent-soft text-urgent" : "bg-paper-2 text-ink"
          }`}
        >
          {error ?? notice}
        </p>
      )}

      {/* Section A: Doctors & Chairs */}
      <section className="space-y-5 rounded-card bg-surface p-6 shadow-card">
        <div>
          <h2 className="text-xl font-bold text-ink">Doctors &amp; chairs</h2>
          <p className="mt-1 text-sm text-muted">
            Changes immediately update your Doctor Board columns and live WhatsApp booking slots.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-muted">Loading doctors…</p>
        ) : (
          <div className="space-y-2.5">
            {doctors.map((doc) => {
              const weekday = doc.schedules?.find((s) => s.dayOfWeek === 1);
              const isEditing = editingDocId === doc.id;
              return (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-input bg-paper-2 px-4 py-3"
                >
                  {isEditing ? (
                    <div className="grid w-full grid-cols-1 gap-2 md:grid-cols-5">
                      <input
                        value={editDoc.name}
                        onChange={(e) => setEditDoc((p) => ({ ...p, name: e.target.value }))}
                        placeholder="Doctor name"
                        className="df-input df-input-app"
                      />
                      <input
                        value={editDoc.qualification}
                        onChange={(e) => setEditDoc((p) => ({ ...p, qualification: e.target.value }))}
                        placeholder="MDS / BDS"
                        className="df-input df-input-app"
                      />
                      <input
                        value={editDoc.specialization}
                        onChange={(e) => setEditDoc((p) => ({ ...p, specialization: e.target.value }))}
                        placeholder="Specialization"
                        className="df-input df-input-app"
                      />
                      <input
                        value={editDoc.chairLabel}
                        onChange={(e) => setEditDoc((p) => ({ ...p, chairLabel: e.target.value }))}
                        placeholder="Chair 1"
                        className="df-input df-input-app"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveDoctor(doc.id)}
                          className="df-btn df-btn-primary df-btn-app !px-3"
                          aria-label="Save doctor"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDocId(null)}
                          className="df-btn df-btn-app !px-3"
                          aria-label="Cancel edit"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {doc.name}{" "}
                          <span className="font-normal text-muted">
                            ({doc.qualification} · {doc.specialization})
                          </span>
                        </p>
                        <p className="text-xs text-muted">
                          {doc.chairLabel ?? "No chair label"}
                          {weekday
                            ? ` · ${weekday.startTime}–${weekday.endTime}${
                                weekday.breakStart && weekday.breakEnd
                                  ? ` (break ${weekday.breakStart}–${weekday.breakEnd})`
                                  : ""
                              }`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDocId(doc.id);
                            setEditDoc({
                              name: doc.name,
                              qualification: doc.qualification,
                              specialization: doc.specialization,
                              chairLabel: doc.chairLabel ?? "",
                            });
                          }}
                          className="df-btn df-btn-app !min-h-[34px] !px-2.5 !text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveDoctor(doc.id, doc.name)}
                          className="df-btn df-btn-app !min-h-[34px] !px-2.5 !text-xs text-urgent hover:bg-urgent-soft"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAddDoctor} className="space-y-3 border-t border-rule pt-4">
          <p className="text-xs font-semibold text-ink-2">Add a new doctor</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              required
              value={newDoc.name}
              onChange={(e) => setNewDoc((p) => ({ ...p, name: e.target.value }))}
              placeholder="Dr. Full Name"
              className="df-input df-input-app"
            />
            <input
              value={newDoc.qualification}
              onChange={(e) => setNewDoc((p) => ({ ...p, qualification: e.target.value }))}
              placeholder="MDS / BDS"
              className="df-input df-input-app"
            />
            <input
              value={newDoc.specialization}
              onChange={(e) => setNewDoc((p) => ({ ...p, specialization: e.target.value }))}
              placeholder="Specialization"
              className="df-input df-input-app"
            />
            <input
              value={newDoc.chairLabel}
              onChange={(e) => setNewDoc((p) => ({ ...p, chairLabel: e.target.value }))}
              placeholder="Chair label (e.g. Chair 1)"
              className="df-input df-input-app"
            />
            <input
              type="time"
              value={newDoc.startTime}
              onChange={(e) => setNewDoc((p) => ({ ...p, startTime: e.target.value }))}
              className="df-input df-input-app"
              aria-label="Shift start time"
            />
            <input
              type="time"
              value={newDoc.endTime}
              onChange={(e) => setNewDoc((p) => ({ ...p, endTime: e.target.value }))}
              className="df-input df-input-app"
              aria-label="Shift end time"
            />
            <input
              type="time"
              value={newDoc.breakStart}
              onChange={(e) => setNewDoc((p) => ({ ...p, breakStart: e.target.value }))}
              className="df-input df-input-app"
              aria-label="Lunch break start"
            />
            <input
              type="time"
              value={newDoc.breakEnd}
              onChange={(e) => setNewDoc((p) => ({ ...p, breakEnd: e.target.value }))}
              className="df-input df-input-app"
              aria-label="Lunch break end"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-ink-2">
              <input
                type="checkbox"
                checked={newDoc.sundayOpen}
                onChange={(e) => setNewDoc((p) => ({ ...p, sundayOpen: e.target.checked }))}
              />
              <span>Available Sundays (09:30–14:00)</span>
            </label>
            <button type="submit" className="df-btn df-btn-primary df-btn-app">
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add doctor</span>
            </button>
          </div>
        </form>
      </section>

      {/* Section B: Services & Prices */}
      <section className="space-y-5 rounded-card bg-surface p-6 shadow-card">
        <div>
          <h2 className="text-xl font-bold text-ink">Services &amp; prices (₹)</h2>
          <p className="mt-1 text-sm text-muted">
            Your WhatsApp AI receptionist quotes these exact prices and durations to patients.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-muted">Loading services…</p>
        ) : (
          <div className="space-y-2.5">
            {services.map((svc) => {
              const isEditing = editingSvcId === svc.id;
              return (
                <div
                  key={svc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-input bg-paper-2 px-4 py-3"
                >
                  {isEditing ? (
                    <div className="grid w-full grid-cols-1 gap-2 md:grid-cols-5">
                      <input
                        value={editSvc.name}
                        onChange={(e) => setEditSvc((p) => ({ ...p, name: e.target.value }))}
                        placeholder="Treatment name"
                        className="df-input df-input-app"
                      />
                      <input
                        type="number"
                        min={10}
                        max={240}
                        value={editSvc.durationMins}
                        onChange={(e) =>
                          setEditSvc((p) => ({ ...p, durationMins: Number(e.target.value) }))
                        }
                        placeholder="Mins"
                        className="df-input df-input-app"
                      />
                      <input
                        type="number"
                        min={0}
                        value={editSvc.priceInr}
                        onChange={(e) =>
                          setEditSvc((p) => ({ ...p, priceInr: Number(e.target.value) }))
                        }
                        placeholder="Price ₹"
                        className="df-input df-input-app"
                      />
                      <input
                        value={editSvc.aftercareText}
                        onChange={(e) => setEditSvc((p) => ({ ...p, aftercareText: e.target.value }))}
                        placeholder="Aftercare note"
                        className="df-input df-input-app"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveService(svc.id)}
                          className="df-btn df-btn-primary df-btn-app !px-3"
                          aria-label="Save service"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSvcId(null)}
                          className="df-btn df-btn-app !px-3"
                          aria-label="Cancel edit"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {svc.name}{" "}
                          <span className="font-mono font-medium text-accent-deep">
                            ₹{svc.priceInr}
                          </span>{" "}
                          <span className="font-normal text-muted">· {svc.durationMins} min</span>
                        </p>
                        {(svc.aftercareText || svc.isRecallEligible) && (
                          <p className="text-xs text-muted">
                            {svc.isRecallEligible ? "6-month recall ON" : ""}
                            {svc.isRecallEligible && svc.aftercareText ? " · " : ""}
                            {svc.aftercareText ?? ""}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSvcId(svc.id);
                            setEditSvc({
                              name: svc.name,
                              durationMins: svc.durationMins,
                              priceInr: svc.priceInr,
                              aftercareText: svc.aftercareText ?? "",
                              isRecallEligible: svc.isRecallEligible,
                            });
                          }}
                          className="df-btn df-btn-app !min-h-[34px] !px-2.5 !text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveService(svc.id, svc.name)}
                          className="df-btn df-btn-app !min-h-[34px] !px-2.5 !text-xs text-urgent hover:bg-urgent-soft"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAddService} className="space-y-3 border-t border-rule pt-4">
          <p className="text-xs font-semibold text-ink-2">Add a new treatment</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              required
              value={newSvc.name}
              onChange={(e) => setNewSvc((p) => ({ ...p, name: e.target.value }))}
              placeholder="Treatment name"
              className="df-input df-input-app"
            />
            <input
              required
              type="number"
              min={10}
              max={240}
              value={newSvc.durationMins}
              onChange={(e) =>
                setNewSvc((p) => ({ ...p, durationMins: Number(e.target.value) }))
              }
              placeholder="Duration (mins)"
              className="df-input df-input-app"
            />
            <input
              required
              type="number"
              min={0}
              value={newSvc.priceInr}
              onChange={(e) => setNewSvc((p) => ({ ...p, priceInr: Number(e.target.value) }))}
              placeholder="Price in ₹"
              className="df-input df-input-app"
            />
            <input
              value={newSvc.aftercareText}
              onChange={(e) => setNewSvc((p) => ({ ...p, aftercareText: e.target.value }))}
              placeholder="Aftercare note (optional)"
              className="df-input df-input-app"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-ink-2">
              <input
                type="checkbox"
                checked={newSvc.isRecallEligible}
                onChange={(e) =>
                  setNewSvc((p) => ({ ...p, isRecallEligible: e.target.checked }))
                }
              />
              <span>Send 6-month repeat checkup reminder</span>
            </label>
            <button type="submit" className="df-btn df-btn-primary df-btn-app">
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add service</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
