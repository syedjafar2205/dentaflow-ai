"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, Calendar, LogOut, MessageSquare, Settings, ShieldCheck } from "lucide-react";
import { AnalyticsStrip } from "@/components/AnalyticsStrip";
import { DoctorQueueBoard } from "@/components/DoctorQueueBoard";
import { LiveInbox } from "@/components/LiveInbox";
import { WalkInBookingModal, type WalkInServiceOption } from "@/components/WalkInBookingModal";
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
    timeLabelIst: "9:00 AM",
    priceInr: 800,
    depositAmountInr: 200,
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
    timeLabelIst: "10:30 AM",
    priceInr: 1500,
    depositAmountInr: 300,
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
    timeLabelIst: "4:30 PM",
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
    timeLabelIst: "2:00 PM",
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
    lastMessageTime: "4:12 PM",
    state: "CONFIRMED",
    hasSeverePain: true,
    messages: [
      { id: "m1", senderKind: "PATIENT", body: "Hi", timeLabel: "4:10 PM" },
      {
        id: "m2",
        senderKind: "AI",
        body: "Welcome to Bright Smile Dental. How can we help today?",
        timeLabel: "4:10 PM",
      },
      {
        id: "m3",
        senderKind: "PATIENT",
        body: "Yes, severe throbbing pain in my lower left tooth",
        timeLabel: "4:12 PM",
      },
      {
        id: "m4",
        senderKind: "AI",
        body: "Noted for Dr. Sara Malik: severe pain (lower left). Booking #DN-1042 confirmed — pay ₹500 at clinic desk.",
        timeLabel: "4:12 PM",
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
    lastMessageTime: "4:18 PM",
    state: "HUMAN_HANDOFF",
    messages: [
      { id: "m5", senderKind: "PATIENT", body: "Talk to reception", timeLabel: "4:17 PM" },
      {
        id: "m6",
        senderKind: "AI",
        body: "Of course. Connecting you to our reception team right away.",
        timeLabel: "4:17 PM",
      },
      {
        id: "m7",
        senderKind: "PATIENT",
        body: "Can I get a GST invoice for insurance?",
        timeLabel: "4:18 PM",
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
  const [clinicName, setClinicName] = useState("Bright Smile Dental Hospital");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("https://g.page/r/bright-smile-dental/review");
  const [waPhoneNumberId, setWaPhoneNumberId] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(
    "Sample booking #DN-1042 · Today 4:30 PM · Root Canal · Pay ₹500 at clinic"
  );

  // Detect authenticated session, hydrate live DB records, and subscribe to SSE
  useEffect(() => {
    let source: EventSource | null = null;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data: { authenticated?: boolean } | null) => {
        if (!data?.authenticated) return;
        setLiveMode(true);
        setToast(null);

        // Hydrate real clinic doctors, services, appointments, conversations, and settings from PostgreSQL
        try {
          const [catalogRes, apptRes, convRes, settingsRes] = await Promise.all([
            fetch("/api/clinics/catalog"),
            fetch("/api/appointments"),
            fetch("/api/conversations"),
            fetch("/api/clinics/settings"),
          ]);

          if (catalogRes.ok) {
            const { doctors: docRows = [], services: svcRows = [] } = (await catalogRes.json()) as {
              doctors?: Array<{ id: string; name: string; chairLabel: string | null; specialization: string }>;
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
                  hour: "numeric",
                  minute: "2-digit",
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
                messages: Array<{ id: string; senderKind: "PATIENT" | "AI" | "STAFF" | "SYSTEM"; body: string; createdAt: string }>;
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
                  hour: "numeric",
                  minute: "2-digit",
                }),
                state: c.state,
                messages: [...c.messages].reverse().map((m) => ({
                  id: m.id,
                  senderKind: m.senderKind,
                  body: m.body,
                  timeLabel: new Date(m.createdAt).toLocaleTimeString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    hour: "numeric",
                    minute: "2-digit",
                  }),
                })),
              }))
            );
          }

          if (settingsRes.ok) {
            const { clinic } = (await settingsRes.json()) as {
              clinic?: { name?: string; googleReviewUrl?: string | null; waPhoneNumberId?: string | null };
            };
            if (clinic?.name) setClinicName(clinic.name);
            if (clinic?.googleReviewUrl) setGoogleReviewUrl(clinic.googleReviewUrl);
            if (clinic?.waPhoneNumberId) setWaPhoneNumberId(clinic.waPhoneNumberId);
          }
        } catch {
          setErrorBanner("Connected to session, but could not load clinic records. Refresh to retry.");
        }

        source = new EventSource("/api/events");
        source.addEventListener("appointment.created", (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as {
              payload?: { bookingCode?: string; serviceName?: string };
            };
            if (parsed.payload?.bookingCode) {
              setToast(
                `New live booking #${parsed.payload.bookingCode} · ${parsed.payload.serviceName ?? "Appointment"}`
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
  }, []);

  const handleStatusChange = async (appointmentId: string, nextStatus: AppointmentStatus) => {
    setErrorBanner(null);
    const previous = appointments;
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status: nextStatus } : a))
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
          setErrorBanner(data.error ?? "Could not update appointment status. Try again.");
          return;
        }
      } catch {
        setAppointments(previous);
        setErrorBanner("Network error while updating appointment status.");
        return;
      }
    }

    if (appt && nextStatus === "COMPLETED") {
      setToast(`Marked #${appt.bookingCode} Completed · Aftercare & review link queued`);
    }
  };

  const handleToggleAi = async (conversationId: string, nextAiPaused: boolean) => {
    setErrorBanner(null);
    const previous = conversations;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              aiPaused: nextAiPaused,
              pausedReason: nextAiPaused ? "Manual takeover by reception" : null,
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

  const handleSendReply = async (conversationId: string, body: string): Promise<boolean> => {
    setErrorBanner(null);
    const previous = conversations;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              aiPaused: true,
              pausedReason: "Manual reply by reception",
              unreadCount: 0,
              lastMessageText: body,
              lastMessageTime: "Now",
              messages: [
                ...c.messages,
                { id: `staff_${Date.now()}`, senderKind: "STAFF", body, timeLabel: "Now" },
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
          setErrorBanner(data.error ?? "Could not send WhatsApp reply. Your draft is still here.");
          return false;
        }
      } catch {
        setConversations(previous);
        setErrorBanner("Network error while sending WhatsApp reply. Your draft is still here.");
        return false;
      }
    }
    return true;
  };

  const handleSaveSettings = async () => {
    setSavedNotice(null);
    setErrorBanner(null);
    if (!liveMode) {
      setSavedNotice("Preview mode: sign in with a connected PostgreSQL database to persist settings.");
      return;
    }
    setSavingSettings(true);
    try {
      const res = await fetch("/api/clinics/settings", {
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
        setErrorBanner(data.error ?? "Could not save clinic settings. Check your inputs.");
        return;
      }
      setSavedNotice("Clinic settings saved securely.");
    } catch {
      setErrorBanner("Network error while saving settings. Your entries are still here.");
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
        const res = await fetch("/api/appointments", {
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
          return { ok: false, error: data.error ?? "Could not save walk-in booking." };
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
              hour: "numeric",
              minute: "2-digit",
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
        setToast(`Walk-in booked #${a.bookingCode} · ${payload.patientName}`);
        return { ok: true };
      } catch {
        return { ok: false, error: "Network error while saving walk-in booking." };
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
    setToast(`Walk-in booked #${code} · ${payload.patientName} at ${payload.timeLabelIst} (preview)`);
    return { ok: true };
  };

  const totalDeposits = appointments
    .filter((a) => a.status === "DEPOSIT_PAID")
    .reduce((sum, a) => sum + a.depositAmountInr, 0);

  return (
    <div className="min-h-screen bg-clinical-grid">
      {toast && (
        <div className="animate-toast-in fixed bottom-4 right-4 z-40 flex max-w-md items-center gap-3 rounded-xl border border-emerald-500/30 bg-[#111816] px-4 py-3 text-xs text-white shadow-xl">
          <Bell className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="flex-1 font-medium">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="px-1.5 py-1 text-[11px] font-medium text-white/70 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#d7ddd7] bg-white text-[#37453e] hover:bg-[#f0f3ef]"
              aria-label="Back to website"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#111816]">
                Bright Smile Dental — Clinic board
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-[#54635c]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#146c43]" />
                {liveMode ? "Live clinic session · SSE connected" : "Sample preview data"} · IST (Asia/Kolkata)
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-xl border border-[#d7ddd7] bg-white p-1">
            <button
              type="button"
              onClick={() => setTab("board")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === "board" ? "bg-[#146c43] text-white" : "text-[#4a5952] hover:bg-[#f3f6f2]"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Doctor board
            </button>
            <button
              type="button"
              onClick={() => setTab("inbox")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === "inbox" ? "bg-[#146c43] text-white" : "text-[#4a5952] hover:bg-[#f3f6f2]"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              WhatsApp inbox
            </button>
            <button
              type="button"
              onClick={() => setTab("settings")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === "settings" ? "bg-[#146c43] text-white" : "text-[#4a5952] hover:bg-[#f3f6f2]"
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              Clinic settings
            </button>
            {liveMode && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#4a5952] hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            )}
          </nav>
        </header>

        {errorBanner && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="font-semibold underline"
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
                  depositsCollectedInr: appointments.reduce((s, a) => s + a.priceInr, 0),
                  noShowRatePct: appointments.length
                    ? (appointments.filter((a) => a.status === "NO_SHOW").length / appointments.length) * 100
                    : 0,
                  aiHandledPct: conversations.length
                    ? Math.round(
                        (conversations.filter((c) => !c.aiPaused).length / conversations.length) * 100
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

        {tab === "settings" && (
          <section className="rounded-2xl border border-[#d7ddd7] bg-white p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#111816]">Clinic settings &amp; encrypted keys</h2>
              <p className="text-xs text-[#54635c]">
                Secrets are encrypted at rest with AES-256-GCM before saving to PostgreSQL.
                {!liveMode && " (Preview mode — sign in to persist changes.)"}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-sm">
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#37453e]">Clinic name</span>
                <input
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2 focus:border-[#146c43] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#37453e]">Google Review link</span>
                <input
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2 focus:border-[#146c43] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#37453e]">Meta WhatsApp Phone Number ID</span>
                <input
                  value={waPhoneNumberId}
                  onChange={(e) => setWaPhoneNumberId(e.target.value)}
                  placeholder="Enter Phone Number ID"
                  className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2 focus:border-[#146c43] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#37453e]">Payment mode</span>
                <input
                  readOnly
                  value="Pay at clinic (Cash / Desk UPI) — direct hospital billing"
                  className="w-full rounded-lg border border-[#e3e8e3] bg-[#f8faf7] px-3 py-2 text-[#54635c]"
                />
              </label>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="ts-button !py-2 !px-4 !text-xs"
              >
                {savingSettings ? "Saving..." : "Save settings"}
              </button>
              {savedNotice && <span className="text-xs text-[#54635c]">{savedNotice}</span>}
            </div>
          </section>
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
