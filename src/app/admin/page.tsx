"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Plus,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";

interface ClinicStaff {
  id: string;
  name: string;
  email: string;
  role: "CLINIC_ADMIN" | "RECEPTIONIST" | "DOCTOR" | "SUPER_ADMIN";
  isActive: boolean;
}

interface AdminClinic {
  id: string;
  slug: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  waPhoneNumberId: string | null;
  isActive: boolean;
  createdAt: string;
  _count: {
    appointments: number;
    patients: number;
    doctors: number;
    users: number;
  };
  users: ClinicStaff[];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export default function AdminPortalPage() {
  const router = useRouter();
  const [clinics, setClinics] = useState<AdminClinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [staffClinicId, setStaffClinicId] = useState<string | null>(null);
  const [savingStaff, setSavingStaff] = useState(false);

  const [form, setForm] = useState({
    name: "",
    slug: "",
    slugEdited: false,
    phone: "",
    address: "",
    city: "",
    state: "Andhra Pradesh",
    googleMapsUrl: "",
    waPhoneNumberId: "",
    doctorName: "",
    adminName: "Hospital Admin",
    adminEmail: "",
    adminPassword: "",
  });

  const [staffForm, setStaffForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "RECEPTIONIST" as "CLINIC_ADMIN" | "RECEPTIONIST" | "DOCTOR",
  });

  const loadClinics = async () => {
    const res = await fetch("/api/admin/clinics");
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setError(data.error ?? "Could not load registered hospitals.");
      return;
    }
    const data = (await res.json()) as { clinics?: AdminClinic[] };
    setClinics(data.clinics ?? []);
  };

  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        async (
          me: { authenticated?: boolean; user?: { role?: string } } | null
        ) => {
          if (!me?.authenticated) {
            router.replace("/login");
            return;
          }
          if (me.user?.role !== "SUPER_ADMIN") {
            router.replace("/dashboard");
            return;
          }
          await loadClinics();
          setLoading(false);
        }
      )
      .catch(() => {
        setError("Could not verify admin session.");
        setLoading(false);
      });
  }, [router]);

  const handleCopy = async (slug: string) => {
    const url = `${origin}/c/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug((cur) => (cur === slug ? null : cur)), 2000);
    } catch {
      setError(`Copy this URL manually: ${url}`);
    }
  };

  const handleCreateClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/clinics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          slug: form.slug,
          phone: form.phone,
          address: form.address,
          city: form.city,
          state: form.state,
          googleMapsUrl: form.googleMapsUrl,
          waPhoneNumberId: form.waPhoneNumberId,
          doctorName: form.doctorName,
          adminName: form.adminName,
          adminEmail: form.adminEmail,
          adminPassword: form.adminPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not register hospital.");
        return;
      }
      setShowCreate(false);
      setForm({
        name: "",
        slug: "",
        slugEdited: false,
        phone: "",
        address: "",
        city: "",
        state: "Andhra Pradesh",
        googleMapsUrl: "",
        waPhoneNumberId: "",
        doctorName: "",
        adminName: "Hospital Admin",
        adminEmail: "",
        adminPassword: "",
      });
      await loadClinics();
    } catch {
      setError("Network error while registering hospital.");
    } finally {
      setCreating(false);
    }
  };

  const handleSaveStaff = async (e: React.FormEvent, clinicId: string) => {
    e.preventDefault();
    setError(null);
    setSavingStaff(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinicId, ...staffForm }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save staff account.");
        return;
      }
      setStaffClinicId(null);
      setStaffForm({ name: "", email: "", password: "", role: "RECEPTIONIST" });
      await loadClinics();
    } catch {
      setError("Network error while saving staff account.");
    } finally {
      setSavingStaff(false);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/login");
  };

  const totalPatients = clinics.reduce((sum, c) => sum + c._count.patients, 0);
  const totalBookings = clinics.reduce((sum, c) => sum + c._count.appointments, 0);
  const waConnected = clinics.filter((c) => Boolean(c.waPhoneNumberId)).length;

  return (
    <div className="min-h-[100dvh] bg-paper">
      <div className="df-container space-y-6 py-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-5">
          <div>
            <h1 className="!max-w-none text-xl font-bold text-ink">
              DentaFlow AI — CEO Admin
            </h1>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>Manage registered hospitals, unique login URLs, and staff accounts</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="df-btn df-btn-primary df-btn-app"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Register hospital</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="df-btn df-btn-app"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-card bg-urgent-soft px-4 py-3 text-sm font-medium text-urgent"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-card bg-surface p-4 shadow-card">
            <p className="text-xs font-medium text-muted">Hospitals</p>
            <p className="mt-1 font-mono text-2xl font-bold text-ink">{clinics.length}</p>
          </div>
          <div className="rounded-card bg-surface p-4 shadow-card">
            <p className="text-xs font-medium text-muted">Total patients</p>
            <p className="mt-1 font-mono text-2xl font-bold text-ink">{totalPatients}</p>
          </div>
          <div className="rounded-card bg-surface p-4 shadow-card">
            <p className="text-xs font-medium text-muted">Total bookings</p>
            <p className="mt-1 font-mono text-2xl font-bold text-ink">{totalBookings}</p>
          </div>
          <div className="rounded-card bg-surface p-4 shadow-card">
            <p className="text-xs font-medium text-muted">WhatsApp linked</p>
            <p className="mt-1 font-mono text-2xl font-bold text-ink">{waConnected}</p>
          </div>
        </section>

        {showCreate && (
          <form
            onSubmit={handleCreateClinic}
            className="space-y-4 rounded-card bg-surface p-6 shadow-lift"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Register a new dental hospital</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-input p-1.5 text-muted hover:bg-paper-2 hover:text-ink"
                aria-label="Close form"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Hospital name *</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      name,
                      slug: prev.slugEdited ? prev.slug : slugify(name),
                    }));
                  }}
                  placeholder="Apex Dental Care"
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Short unique URL slug *</span>
                <input
                  required
                  value={form.slug}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      slug: slugify(e.target.value),
                      slugEdited: true,
                    }))
                  }
                  placeholder="apex-kurnool"
                  className="df-input df-input-app font-mono"
                />
                <span className="block font-mono text-xs text-muted">
                  {origin}/c/{form.slug || "hospital-slug"}
                </span>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Hospital phone *</span>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Meta Phone Number ID (optional)</span>
                <input
                  value={form.waPhoneNumberId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, waPhoneNumberId: e.target.value }))
                  }
                  placeholder="15-digit Meta ID"
                  className="df-input df-input-app font-mono"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-medium text-ink-2">Street address *</span>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Main Road, Near Bus Stand"
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">City *</span>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                  placeholder="Kurnool"
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">State *</span>
                <input
                  required
                  value={form.state}
                  onChange={(e) => setForm((prev) => ({ ...prev, state: e.target.value }))}
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Lead doctor name</span>
                <input
                  value={form.doctorName}
                  onChange={(e) => setForm((prev) => ({ ...prev, doctorName: e.target.value }))}
                  placeholder="Dr. Rajesh Rao"
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Google Maps link (optional)</span>
                <input
                  value={form.googleMapsUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, googleMapsUrl: e.target.value }))}
                  placeholder="https://maps.google.com/..."
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Hospital admin email *</span>
                <input
                  required
                  type="email"
                  value={form.adminEmail}
                  onChange={(e) => setForm((prev) => ({ ...prev, adminEmail: e.target.value }))}
                  placeholder="admin@apexdental.in"
                  className="df-input df-input-app"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink-2">Hospital admin password (min 8 chars) *</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={form.adminPassword}
                  onChange={(e) => setForm((prev) => ({ ...prev, adminPassword: e.target.value }))}
                  placeholder="Strong password"
                  className="df-input df-input-app"
                />
              </label>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={creating}
                className="df-btn df-btn-primary df-btn-app"
              >
                {creating ? "Creating…" : "Create hospital & login URL"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="df-btn df-btn-app"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <section className="space-y-4">
          {loading ? (
            <div className="rounded-card bg-surface p-8 text-center text-sm text-muted shadow-card">
              Loading hospitals…
            </div>
          ) : clinics.length === 0 ? (
            <div className="rounded-card bg-surface p-8 text-center text-sm text-muted shadow-card">
              No hospitals registered yet. Click &ldquo;Register hospital&rdquo; to create your first one.
            </div>
          ) : (
            clinics.map((clinic) => {
              const loginUrl = `${origin}/c/${clinic.slug}`;
              const isAddingStaff = staffClinicId === clinic.id;
              return (
                <article
                  key={clinic.id}
                  className="space-y-4 rounded-card bg-surface p-5 shadow-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Building2 className="h-4 w-4 text-accent" aria-hidden="true" />
                        <h2 className="text-lg font-bold text-ink">{clinic.name}</h2>
                        {clinic.waPhoneNumberId && (
                          <span className="rounded-input bg-paper-2 px-2 py-0.5 font-mono text-xs text-ink-2">
                            WA {clinic.waPhoneNumberId}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted">
                        {clinic.city}, {clinic.state} · {clinic.phone} ·{" "}
                        {clinic._count.doctors} doctor(s) · {clinic._count.patients} patient(s) ·{" "}
                        {clinic._count.appointments} booking(s)
                      </p>
                    </div>

                    <Link
                      href={`/dashboard?clinicId=${clinic.id}`}
                      className="df-btn df-btn-primary df-btn-app"
                    >
                      <span>Open chair board</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-input bg-paper-2 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted">Unique hospital login URL</p>
                      <p className="truncate font-mono text-sm font-medium text-ink">
                        {loginUrl}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(clinic.slug)}
                      className="df-btn df-btn-app !min-h-[34px] !px-3 !text-xs"
                    >
                      {copiedSlug === clinic.slug ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-2 border-t border-rule pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink-2">
                        Staff logins ({clinic.users.length})
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setStaffClinicId(isAddingStaff ? null : clinic.id)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-accent-deep hover:underline"
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isAddingStaff ? "Cancel" : "Add / reset staff"}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {clinic.users.map((u) => (
                        <span
                          key={u.id}
                          className="inline-flex items-center gap-1.5 rounded-input bg-paper-2 px-2.5 py-1 text-xs text-ink-2"
                        >
                          <span className="font-medium text-ink">{u.email}</span>
                          <span className="font-mono text-muted">({u.role})</span>
                        </span>
                      ))}
                    </div>

                    {isAddingStaff && (
                      <form
                        onSubmit={(e) => handleSaveStaff(e, clinic.id)}
                        className="mt-2 grid grid-cols-1 gap-3 rounded-input bg-paper-2 p-3 md:grid-cols-5"
                      >
                        <input
                          required
                          placeholder="Staff name"
                          value={staffForm.name}
                          onChange={(e) =>
                            setStaffForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                          className="df-input df-input-app"
                        />
                        <input
                          required
                          type="email"
                          placeholder="staff@hospital.in"
                          value={staffForm.email}
                          onChange={(e) =>
                            setStaffForm((prev) => ({ ...prev, email: e.target.value }))
                          }
                          className="df-input df-input-app"
                        />
                        <input
                          required
                          type="password"
                          minLength={8}
                          placeholder="Password (8+)"
                          value={staffForm.password}
                          onChange={(e) =>
                            setStaffForm((prev) => ({ ...prev, password: e.target.value }))
                          }
                          className="df-input df-input-app"
                        />
                        <select
                          value={staffForm.role}
                          onChange={(e) =>
                            setStaffForm((prev) => ({
                              ...prev,
                              role: e.target.value as "CLINIC_ADMIN" | "RECEPTIONIST" | "DOCTOR",
                            }))
                          }
                          className="df-input df-input-app"
                        >
                          <option value="RECEPTIONIST">RECEPTIONIST</option>
                          <option value="CLINIC_ADMIN">CLINIC_ADMIN</option>
                          <option value="DOCTOR">DOCTOR</option>
                        </select>
                        <button
                          type="submit"
                          disabled={savingStaff}
                          className="df-btn df-btn-primary df-btn-app"
                        >
                          {savingStaff ? "Saving…" : "Save login"}
                        </button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
