"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Calendar,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { AnalyticsStrip } from "@/components/AnalyticsStrip";
import { ClinicSetupManager } from "@/components/ClinicSetupManager";
import { DoctorQueueBoard } from "@/components/DoctorQueueBoard";
import { LiveInbox } from "@/components/LiveInbox";
import {
  WalkInBookingModal,
  type WalkInServiceOption,
} from "@/components/WalkInBookingModal";
import type {
  AppointmentStatus,
  DashboardAppointment,
  DashboardConversation,
  DashboardDoctor,
} from "@/types/dashboard";

const DEMO_DOCTORS: DashboardDoctor[] = [
  { id: "doc-1", name: "Dr. Sara Malik", chairLabel: "Chair 1", specialization: "General Dentistry" },
  { id: "doc-2", name: "Dr. Omar Khan", chairLabel: "Chair 2", specialization: "Orthodontics" },
  { id: "doc-3", name: "Dr. Priya Nair", chairLabel: "Chair 3", specialization: "Endodontics" },
];

const INITIAL_APPTS: DashboardAppointment[] = [
  {
    id: "a1",
    bookingCode: "DN-1040",
    patientName: "Aarav Mehta",
    patientPhone: "919820112233",
    doctorId: "doc-1",
    serviceName: "Checkup + Cleaning",
    durationMins: 30,
    slotStartIso: "2026-12-31T09:00:00+05:30",
    timeLabelIst: "09:00",
    priceInr: 800,
    depositAmountInr: 0,
    status: "COMPLETED",
    source: "WHATSAPP",
    triageHasPain: false,
    triageSeverity: "NONE",
    triageLocation: null,
    triageSummary: null,
    triageRawNote: null,
  },
  {
    id: "a2",
    bookingCode: "DN-1041",
    patientName: "Rajesh Patel",
    patientPhone: "919811223344",
    doctorId: "doc-1",
    serviceName: "Dental Filling",
    durationMins: 45,
    slotStartIso: "2026-12-31T10:30:00+05:30",
    timeLabelIst: "10:30",
    priceInr: 1500,
    depositAmountInr: 0,
    status: "IN_CHAIR",
    source: "WHATSAPP",
    triageHasPain: true,
    triageSeverity: "MILD",
    triageLocation: "upper right",
    triageSummary: "Sensitivity to cold drinks in upper right tooth.",
    triageRawNote: "Mild sensitivity when drinking cold water on upper right",
  },
  {
    id: "a3",
    bookingCode: "DN-1042",
    patientName: "Neha Verma",
    patientPhone: "919876543210",
    doctorId: "doc-1",
    serviceName: "Root Canal Consultation",
    durationMins: 45,
    slotStartIso: "2026-12-31T16:30:00+05:30",
    timeLabelIst: "16:30",
    priceInr: 500,
    depositAmountInr: 0,
    status: "CONFIRMED",
    source: "WHATSAPP",
    triageHasPain: true,
    triageSeverity: "SEVERE",
    triageLocation: "lower left",
    triageSummary: "Severe throbbing pain with mild swelling in lower left molar.",
    triageRawNote: "Yes, severe throbbing pain in my lower left tooth since last night",
  },
  {
    id: "a4",
    bookingCode: "DN-1043",
    patientName: "Ananya Iyer",
    patientPhone: "919900112233",
    doctorId: "doc-2",
    serviceName: "Braces Adjustment",
    durationMins: 30,
    slotStartIso: "2026-12-31T14:00:00+05:30",
    timeLabelIst: "14:00",
    priceInr: 1200,
    depositAmountInr: 0,
    status: "CONFIRMED",
    source: "WHATSAPP",
    triageHasPain: false,
    triageSeverity: "NONE",
    triageLocation: null,
    triageSummary: null,
    triageRawNote: null,
  },
];

const INITIAL_CONVERSATIONS: DashboardConversation[] = [
  {
    id: "c1",
    patientName: "Neha Verma",
    waPhone: "919876543210",
    aiPaused: false,
    pausedReason: null,
    unreadCount: 1,
    lastMessageText: "Yes, severe throbbing pain in my lower left tooth",
    lastMessageTime: "16:12",
    state: "CONFIRMED",
    hasSeverePain: true,
    messages: [
      { id: "m1", senderKind: "PATIENT", body: "Hi", timeLabel: "16:10" },
      {
        id: "m2",
        senderKind: "AI",
        body: "Welcome to Bright Smile Dental. How can we help today?",
        timeLabel: "16:10",
      },
      {
        id: "m3",
        senderKind: "PATIENT",
        body: "Yes, severe throbbing pain in my lower left tooth",
        timeLabel: "16:12",
      },
      {
        id: "m4",
        senderKind: "AI",
        body: "Noted for Dr. Sara Malik: severe pain (lower left). Booking #DN-1042 confirmed. Pay ₹500 at clinic desk.",
        timeLabel: "16:12",
      },
    ],
  },
  {
    id: "c2",
    patientName: "Vikram Rao",
    waPhone: "919845001122",
    aiPaused: true,
    pausedReason: "Patient requested human reception",
    unreadCount: 2,
    lastMessageText: "Can I get a GST invoice for insurance?",
    lastMessageTime: "16:18",
    state: "HUMAN_HANDOFF",
    messages: [
      { id: "m5", senderKind: "PATIENT", body: "Talk to reception", timeLabel: "16:17" },
      {
        id: "m6",
        senderKind: "AI",
        body: "Connecting you to reception now.",
        timeLabel: "16:17",
      },
      {
        id: "m7",
        senderKind: "PATIENT",
        body: "Can I get a GST invoice for insurance?",
        timeLabel: "16:18",
      },
    ],
  },
];

const DEMO_SERVICES: WalkInServiceOption[] = [
  { id: "svc-checkup", name: "Checkup + Cleaning" },
  { id: "svc-whitening", name: "Teeth Whitening" },
  { id: "svc-filling", name: "Dental Filling" },
  { id: "svc-rct", name: "Root Canal Consultation" },
  { id: "svc-braces", name: "Braces Consultation" },
];

export default function DashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"board" | "inbox" | "settings">("board");
  const [doctors, setDoctors] = useState<DashboardDoctor[]>(DEMO_DOCTORS);
  const [services, setServices] = useState<WalkInServiceOption[]>(DEMO_SERVICES);
  const [appointments, setAppointments] = useState<DashboardAppointment[]>(INITIAL_APPTS);
  const [conversations, setConversations] = useState<DashboardConversation[]>(INITIAL_CONVERSATIONS);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [liveMode, setLiveMode] = useState(false);
  const [authRole, setAuthRole] = useState<string | null>(null);
  const [activeClinicId, setActiveClinicId] = useState<string | null>(null);
  const [clinicName, setClinicName] = useState("Smile Superspeciality Dental Hospital");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("https://share.google/cOqij4hgemk16Z9v9");
  const [waPhoneNumberId, setWaPhoneNumberId] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(
    "Sample booking #DN-1042 at 16:30. Root canal check, pay ₹500 at clinic."
  );

  useEffect(() => {
    let source: EventSource | null = null;
    const requestedClinicId = new URLSearchParams(window.location.search).get("clinicId");
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data: { authenticated?: boolean; user?: { role?: string; clinicId?: string | null } } | null) => {
        if (!data?.authenticated) return;
        const role = data.user?.role ?? null;
        if (role === "SUPER_ADMIN" && !requestedClinicId) {
          router.replace("/admin");
          return;
        }
        setAuthRole(role);
        const scopedClinicId = role === "SUPER_ADMIN" ? requestedClinicId : null;
        setActiveClinicId(scopedClinicId);
        const qs = scopedClinicId ? `?clinicId=${encodeURIComponent(scopedClinicId)}` : "";

        setLiveMode(true);
        setToast(null);

        try {
          const [catalogRes, apptRes, convRes, settingsRes] = await Promise.all([
            fetch(`/api/clinics/catalog${qs}`),
            fetch(`/api/appointments${qs}`),
            fetch(`/api/conversations${qs}`),
            fetch(`/api/clinics/settings${qs}`),
          ]);

          if (catalogRes.ok) {
            const { doctors: docRows = [], services: svcRows = [] } =
              (await catalogRes.json()) as {
                doctors?: Array<{
                  id: string;
                  name: string;
                  chairLabel: string | null;
                  specialization: string;
                }>;
                services?: Array<{ id: string; name: string }>;
              };
            setDoctors(
              docRows.map((d) => ({
                id: d.id,
                name: d.name,
                chairLabel: d.chairLabel ?? "Chair",
                specialization: d.specialization,
              }))
            );
            setServices(svcRows.map((s) => ({ id: s.id, name: s.name })));
          }

          if (apptRes.ok) {
            const { appointments: rows = [] } = (await apptRes.json()) as {
              appointments?: Array<{
                id: string;
                bookingCode: string;
                doctorId: string;
                slotStart: string;
                priceInr: number;
                depositAmountInr: number;
                status: AppointmentStatus;
                source: "WHATSAPP" | "WALK_IN" | "DASHBOARD";
                triageHasPain: boolean;
                triageSeverity: "NONE" | "MILD" | "SEVERE";
                triageLocation: string | null;
                triageSummary: string | null;
                triageRawNote: string | null;
                patient: { name: string; phone: string };
                service: { name: string; durationMins: number };
              }>;
            };
            setAppointments(
              rows.map((r) => ({
                id: r.id,
                bookingCode: r.bookingCode,
                patientName: r.patient.name,
                patientPhone: r.patient.phone,
                doctorId: r.doctorId,
                serviceName: r.service.name,
                durationMins: r.service.durationMins,
                slotStartIso: r.slotStart,
                timeLabelIst: new Date(r.slotStart).toLocaleTimeString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }),
                priceInr: r.priceInr,
                depositAmountInr: r.depositAmountInr,
                status: r.status,
                source: r.source,
                triageHasPain: r.triageHasPain,
                triageSeverity: r.triageSeverity,
                triageLocation: r.triageLocation,
                triageSummary: r.triageSummary,
                triageRawNote: r.triageRawNote,
              }))
            );
          }

          if (convRes.ok) {
            const { conversations: rows = [] } = (await convRes.json()) as {
              conversations?: Array<{
                id: string;
                waPhone: string;
                aiPaused: boolean;
                pausedReason: string | null;
                unreadCount: number;
                lastMessageText: string | null;
                lastMessageAt: string;
                state: string;
                patient: { name: string };
                messages: Array<{
                  id: string;
                  senderKind: "PATIENT" | "AI" | "STAFF" | "SYSTEM";
                  body: string;
                  createdAt: string;
                }>;
              }>;
            };
            setConversations(
              rows.map((c) => ({
                id: c.id,
                patientName: c.patient.name,
                waPhone: c.waPhone,
                aiPaused: c.aiPaused,
                pausedReason: c.pausedReason,
                unreadCount: c.unreadCount,
                lastMessageText: c.lastMessageText ?? "",
                lastMessageTime: new Date(c.lastMessageAt).toLocaleTimeString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }),
                state: c.state,
                messages: [...c.messages].reverse().map((m) => ({
                  id: m.id,
                  senderKind: m.senderKind,
                  body: m.body,
                  timeLabel: new Date(m.createdAt).toLocaleTimeString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                  }),
                })),
              }))
            );
          }

          if (settingsRes.ok) {
            const { clinic } = (await settingsRes.json()) as {
              clinic?: {
                name?: string;
                googleReviewUrl?: string | null;
                waPhoneNumberId?: string | null;
              };
            };
            if (clinic?.name) setClinicName(clinic.name);
            if (clinic?.googleReviewUrl) setGoogleReviewUrl(clinic.googleReviewUrl);
            if (clinic?.waPhoneNumberId) setWaPhoneNumberId(clinic.waPhoneNumberId);
          }
        } catch {
          setErrorBanner("Could not load clinic records. Refresh the page to retry.");
        }

        source = new EventSource(`/api/events${qs}`);
        source.addEventListener("appointment.created", (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as {
              payload?: { bookingCode?: string; serviceName?: string };
            };
            if (parsed.payload?.bookingCode) {
              setToast(
                `New booking #${parsed.payload.bookingCode}: ${
                  parsed.payload.serviceName ?? "Appointment"
                }`
              );
            }
          } catch {
            // ignore malformed event
          }
        });
      })
      .catch(() => undefined);

    return () => {
      source?.close();
    };
  }, [router]);

  const handleStatusChange = async (
    appointmentId: string,
    nextStatus: AppointmentStatus
  ) => {
    setErrorBanner(null);
    const previous = appointments;
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentId ? { ...a, status: nextStatus } : a
      )
    );
    const appt = appointments.find((a) => a.id === appointmentId);

    if (liveMode) {
      try {
        const res = await fetch(`/api/appointments/${appointmentId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        });
        if (!res.ok) {
          const data = (await res.json()) as { error?: string };
          setAppointments(previous);
          setErrorBanner(
            data.error ?? "Could not update visit status. Try again."
          );
          return;
        }
      } catch {
        setAppointments(previous);
        setErrorBanner("Network error while updating visit status.");
        return;
      }
    }

    if (appt && nextStatus === "COMPLETED") {
      setToast(
        `Visit #${appt.bookingCode} completed. Aftercare and review link queued.`
      );
    }
  };

  const handleToggleAi = async (
    conversationId: string,
    nextAiPaused: boolean
  ) => {
    setErrorBanner(null);
    const previous = conversations;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              aiPaused: nextAiPaused,
              pausedReason: nextAiPaused ? "manual takeover by reception" : null,
              unreadCount: 0,
            }
          : c
      )
    );

    if (liveMode) {
      try {
        const res = await fetch(`/api/conversations/${conversationId}/toggle-ai`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ aiPaused: nextAiPaused }),
        });
        if (!res.ok) {
          const data = (await res.json()) as { error?: string };
          setConversations(previous);
          setErrorBanner(data.error ?? "Could not update AI takeover state.");
        }
      } catch {
        setConversations(previous);
        setErrorBanner("Network error while updating AI takeover state.");
      }
    }
  };

  const handleSendReply = async (
    conversationId: string,
    body: string
  ): Promise<boolean> => {
    setErrorBanner(null);
    const previous = conversations;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              aiPaused: true,
              pausedReason: "manual reply by reception",
              unreadCount: 0,
              lastMessageText: body,
              lastMessageTime: "Now",
              messages: [
                ...c.messages,
                {
                  id: `staff_${Date.now()}`,
                  senderKind: "STAFF",
                  body,
                  timeLabel: "Now",
                },
              ],
            }
          : c
      )
    );

    if (liveMode) {
      try {
        const res = await fetch(`/api/conversations/${conversationId}/reply`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        });
        if (!res.ok) {
          const data = (await res.json()) as { error?: string };
          setConversations(previous);
          setErrorBanner(
            data.error ?? "Could not send reply. Your draft is still in the box."
          );
          return false;
        }
      } catch {
        setConversations(previous);
        setErrorBanner(
          "Network error while sending reply. Your draft is still in the box."
        );
        return false;
      }
    }
    return true;
  };

  const handleSaveSettings = async () => {
    setSavedNotice(null);
    setErrorBanner(null);
    if (!liveMode) {
      setSavedNotice(
        "Preview mode: sign in with a connected PostgreSQL database to save changes."
      );
      return;
    }
    setSavingSettings(true);
    try {
      const qs = activeClinicId ? `?clinicId=${encodeURIComponent(activeClinicId)}` : "";
      const res = await fetch(`/api/clinics/settings${qs}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: clinicName.trim(),
          googleReviewUrl: googleReviewUrl.trim() || null,
          waPhoneNumberId: waPhoneNumberId.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorBanner(
          data.error ?? "Could not save settings. Check your inputs and retry."
        );
        return;
      }
      setSavedNotice("Clinic settings saved.");
    } catch {
      setErrorBanner(
        "Network error while saving settings. Your entries are still here."
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setLiveMode(false);
    router.push("/login");
  };

  const handleCreateWalkIn = async (payload: {
    patientName: string;
    patientPhone: string;
    doctorId: string;
    serviceId: string;
    serviceName: string;
    slotStartIso: string;
    timeLabelIst: string;
    painNote: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    setErrorBanner(null);
    if (liveMode) {
      try {
        const qs = activeClinicId ? `?clinicId=${encodeURIComponent(activeClinicId)}` : "";
        const res = await fetch(`/api/appointments${qs}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            patientName: payload.patientName,
            patientPhone: payload.patientPhone.replace(/\s+/g, ""),
            doctorId: payload.doctorId,
            serviceId: payload.serviceId,
            slotStartIso: payload.slotStartIso,
            paymentMethod: "PAY_AT_CLINIC",
            painNote: payload.painNote || undefined,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          appointment?: {
            id: string;
            bookingCode: string;
            doctorId: string;
            slotStart: string;
            priceInr: number;
            depositAmountInr: number;
            status: AppointmentStatus;
            triageHasPain: boolean;
            triageSeverity: "NONE" | "MILD" | "SEVERE";
            triageLocation: string | null;
            triageSummary: string | null;
            triageRawNote: string | null;
            service?: { name: string; durationMins: number };
          };
        };
        if (!res.ok || !data.appointment) {
          return {
            ok: false,
            error: data.error ?? "Could not save walk-in booking.",
          };
        }
        const a = data.appointment;
        setAppointments((prev) => [
          ...prev,
          {
            id: a.id,
            bookingCode: a.bookingCode,
            patientName: payload.patientName,
            patientPhone: payload.patientPhone,
            doctorId: a.doctorId,
            serviceName: a.service?.name ?? payload.serviceName,
            durationMins: a.service?.durationMins ?? 30,
            slotStartIso: a.slotStart,
            timeLabelIst: new Date(a.slotStart).toLocaleTimeString("en-IN", {
              timeZone: "Asia/Kolkata",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }),
            priceInr: a.priceInr,
            depositAmountInr: a.depositAmountInr,
            status: a.status,
            source: "WALK_IN",
            triageHasPain: a.triageHasPain,
            triageSeverity: a.triageSeverity,
            triageLocation: a.triageLocation,
            triageSummary: a.triageSummary,
            triageRawNote: a.triageRawNote,
          },
        ]);
        setToast(`Walk-in booked #${a.bookingCode} for ${payload.patientName}.`);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "Network error while saving walk-in booking.",
        };
      }
    }

    const code = `DN-${1044 + appointments.length}`;
    const hasPain = payload.painNote.length > 0;
    const isSevere = /severe|swelling|bleeding|throbbing/i.test(payload.painNote);
    const newAppt: DashboardAppointment = {
      id: `walk_${Date.now()}`,
      bookingCode: code,
      patientName: payload.patientName,
      patientPhone: payload.patientPhone,
      doctorId: payload.doctorId,
      serviceName: payload.serviceName,
      durationMins: 30,
      slotStartIso: payload.slotStartIso,
      timeLabelIst: payload.timeLabelIst,
      priceInr: 800,
      depositAmountInr: 0,
      status: "CONFIRMED",
      source: "WALK_IN",
      triageHasPain: hasPain,
      triageSeverity: isSevere ? "SEVERE" : hasPain ? "MILD" : "NONE",
      triageLocation: null,
      triageSummary: hasPain ? payload.painNote : null,
      triageRawNote: hasPain ? payload.painNote : null,
    };
    setAppointments((prev) => [...prev, newAppt]);
    setToast(
      `Walk-in booked #${code} for ${payload.patientName} at ${payload.timeLabelIst} (preview).`
    );
    return { ok: true };
  };

  const canManageSetup =
    !liveMode ||
    authRole === "DOCTOR" ||
    authRole === "CLINIC_ADMIN" ||
    authRole === "SUPER_ADMIN";

  const refreshCatalog = async (clinicIdOverride?: string | null) => {
    const cid = clinicIdOverride !== undefined ? clinicIdOverride : activeClinicId;
    const qs = cid ? `?clinicId=${encodeURIComponent(cid)}` : "";
    const catalogRes = await fetch(`/api/clinics/catalog${qs}`);
    if (catalogRes.ok) {
      const { doctors: docRows = [], services: svcRows = [] } =
        (await catalogRes.json()) as {
          doctors?: Array<{
            id: string;
            name: string;
            chairLabel: string | null;
            specialization: string;
          }>;
          services?: Array<{ id: string; name: string }>;
        };
      setDoctors(
        docRows.map((d) => ({
          id: d.id,
          name: d.name,
          chairLabel: d.chairLabel ?? "Chair",
          specialization: d.specialization,
        }))
      );
      setServices(svcRows.map((s) => ({ id: s.id, name: s.name })));
    }
  };

  const totalDeposits = appointments
    .filter((a) => a.status === "DEPOSIT_PAID")
    .reduce((sum, a) => sum + a.depositAmountInr, 0);

  return (
    <div className="min-h-[100dvh] bg-paper">
      {toast && (
        <div
          role="status"
          className="df-enter fixed bottom-5 right-5 z-toast flex max-w-md items-center gap-3 rounded-card bg-ink px-4 py-3 text-xs text-paper shadow-lift"
        >
          <Bell
            className="h-4 w-4 shrink-0 text-accent-soft"
            aria-hidden="true"
          />
          <span className="flex-1 font-medium">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="min-h-[32px] rounded-input px-2.5 py-1 text-xs font-medium text-paper whitespace-nowrap hover:bg-ink-surface focus-visible:outline-accent-soft"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="df-container space-y-6 py-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="df-btn df-btn-app !px-2.5"
              aria-label="Back to website"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div>
              <h1 className="!max-w-none text-xl font-bold text-ink">
                {clinicName}: Clinic board
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>
                  {liveMode
                    ? "Live clinic session, SSE connected (IST)"
                    : "Sample preview data (IST)"}
                </span>
              </p>
            </div>
          </div>

          <nav
            aria-label="Dashboard sections"
            className="flex flex-wrap items-center gap-1.5 rounded-card bg-paper-2 p-1"
          >
            <button
              type="button"
              onClick={() => setTab("board")}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-input px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                tab === "board"
                  ? "bg-accent text-accent-ink"
                  : "text-ink-2 hover:bg-paper-3 hover:text-ink"
              }`}
            >
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Doctor board</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("inbox")}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-input px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                tab === "inbox"
                  ? "bg-accent text-accent-ink"
                  : "text-ink-2 hover:bg-paper-3 hover:text-ink"
              }`}
            >
              <MessageSquare
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>WhatsApp inbox</span>
            </button>
            {canManageSetup && (
              <button
                type="button"
                onClick={() => setTab("settings")}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-input px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                  tab === "settings"
                    ? "bg-accent text-accent-ink"
                    : "text-ink-2 hover:bg-paper-3 hover:text-ink"
                }`}
              >
                <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Settings</span>
              </button>
            )}
            {liveMode && authRole === "SUPER_ADMIN" && (
              <Link
                href="/admin"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-input px-3 text-xs font-medium text-accent-deep whitespace-nowrap transition-colors duration-150 hover:bg-paper-3"
              >
                <span>CEO Admin</span>
              </Link>
            )}
            {liveMode && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-input px-3 text-xs font-medium text-ink-2 whitespace-nowrap transition-colors duration-150 hover:bg-urgent-soft hover:text-urgent"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            )}
          </nav>
        </header>

        {errorBanner && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-card bg-urgent-soft px-4 py-3 text-sm font-medium text-urgent"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        <AnalyticsStrip
          data={
            liveMode
              ? {
                  bookingsToday: appointments.length,
                  bookingsMonth: appointments.length,
                  depositsCollectedInr: appointments.reduce(
                    (s, a) => s + a.priceInr,
                    0
                  ),
                  noShowRatePct: appointments.length
                    ? (appointments.filter((a) => a.status === "NO_SHOW")
                        .length /
                        appointments.length) *
                      100
                    : 0,
                  aiHandledPct: conversations.length
                    ? Math.round(
                        (conversations.filter((c) => !c.aiPaused).length /
                          conversations.length) *
                          100
                      )
                    : 100,
                }
              : {
                  bookingsToday: appointments.length,
                  bookingsMonth: 184 + appointments.length,
                  depositsCollectedInr: 42500 + totalDeposits,
                  noShowRatePct: 3.8,
                  aiHandledPct: 86,
                }
          }
        />

        {tab === "board" && (
          <DoctorQueueBoard
            doctors={doctors}
            appointments={appointments}
            onStatusChange={handleStatusChange}
            onOpenWalkIn={() => setWalkInOpen(true)}
          />
        )}

        {tab === "inbox" && (
          <LiveInbox
            conversations={conversations}
            onToggleAi={handleToggleAi}
            onSendReply={handleSendReply}
          />
        )}

        {tab === "settings" && canManageSetup && (
          <div className="space-y-6">
            <ClinicSetupManager
              liveMode={liveMode}
              clinicIdQuery={
                activeClinicId
                  ? `?clinicId=${encodeURIComponent(activeClinicId)}`
                  : ""
              }
              onCatalogChanged={() => refreshCatalog()}
            />

            <section className="space-y-6 rounded-card bg-surface p-6 shadow-card">
            <div>
              <h2 className="text-xl font-bold text-ink">
                Clinic settings and keys
              </h2>
              <p className="mt-1 text-sm text-muted">
                Secrets are encrypted with AES-256-GCM before saving to
                PostgreSQL.
                {!liveMode && " Preview mode: sign in to save changes."}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-ink-2">
                  Clinic name
                </span>
                <input
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  className="df-input df-input-app"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-ink-2">
                  Google Review link
                </span>
                <input
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  className="df-input df-input-app"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-ink-2">
                  Meta WhatsApp Phone Number ID
                </span>
                <input
                  value={waPhoneNumberId}
                  onChange={(e) => setWaPhoneNumberId(e.target.value)}
                  placeholder="Enter Phone Number ID"
                  className="df-input df-input-app"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-ink-2">
                  Payment mode
                </span>
                <input
                  readOnly
                  value="Pay at clinic (cash or UPI at desk)"
                  className="df-input df-input-app bg-paper-2 text-muted"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="df-btn df-btn-primary df-btn-app"
              >
                {savingSettings ? "Saving…" : "Save settings"}
              </button>
              <p className="min-h-[1lh] text-sm text-muted">
                {savedNotice ?? " "}
              </p>
            </div>
            </section>
          </div>
        )}
      </div>

      <WalkInBookingModal
        open={walkInOpen}
        doctors={doctors}
        services={services}
        onClose={() => setWalkInOpen(false)}
        onCreate={handleCreateWalkIn}
      />
    </div>
  );
}
