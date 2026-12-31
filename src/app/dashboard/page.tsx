"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, Calendar, MessageSquare, Settings, ShieldCheck } from "lucide-react";
import { AnalyticsStrip } from "@/components/AnalyticsStrip";
import { DoctorQueueBoard } from "@/components/DoctorQueueBoard";
import { LiveInbox } from "@/components/LiveInbox";
import { WalkInBookingModal } from "@/components/WalkInBookingModal";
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
    depositAmountInr: 500,
    status: "DEPOSIT_PAID",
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
        body: "Noted for Dr. Sara Malik: severe pain (lower left). Booking #DN-1042 confirmed — ₹500 UPI deposit received.",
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

export default function DashboardPage() {
  const [tab, setTab] = useState<"board" | "inbox" | "settings">("board");
  const [appointments, setAppointments] = useState<DashboardAppointment[]>(INITIAL_APPTS);
  const [conversations, setConversations] = useState<DashboardConversation[]>(INITIAL_CONVERSATIONS);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [liveMode, setLiveMode] = useState(false);
  const [toast, setToast] = useState<string | null>(
    "Sample booking #DN-1042 · Today 4:30 PM · Root Canal · Pay ₹500 at clinic"
  );

  // Detect authenticated session and subscribe to live tenant SSE updates when connected
  useEffect(() => {
    let source: EventSource | null = null;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean } | null) => {
        if (!data?.authenticated) return;
        setLiveMode(true);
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

  const handleStatusChange = (appointmentId: string, nextStatus: AppointmentStatus) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status: nextStatus } : a))
    );
    const appt = appointments.find((a) => a.id === appointmentId);
    if (appt && nextStatus === "COMPLETED") {
      setToast(`Marked #${appt.bookingCode} Completed · Aftercare & review link queued`);
    }
  };

  const handleToggleAi = (conversationId: string, nextAiPaused: boolean) => {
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
  };

  const handleSendReply = (conversationId: string, body: string) => {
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
  };

  const handleCreateWalkIn = (payload: {
    patientName: string;
    patientPhone: string;
    doctorId: string;
    serviceName: string;
    timeLabelIst: string;
    painNote: string;
  }) => {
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
      slotStartIso: new Date().toISOString(),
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
    setToast(`Walk-in booked #${code} · ${payload.patientName} at ${payload.timeLabelIst}`);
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
          </nav>
        </header>

        <AnalyticsStrip
          data={{
            bookingsToday: appointments.length,
            bookingsMonth: 184 + appointments.length,
            depositsCollectedInr: 42500 + totalDeposits,
            noShowRatePct: 3.8,
            aiHandledPct: 86,
          }}
        />

        {tab === "board" && (
          <DoctorQueueBoard
            doctors={DEMO_DOCTORS}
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
              <h2 className="text-base font-semibold text-[#111816]">Clinic settings & encrypted keys</h2>
              <p className="text-xs text-[#54635c]">
                Secrets are encrypted at rest with AES-256-GCM before saving to PostgreSQL.
                (Preview form — connect PostgreSQL to persist.)
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-sm">
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#37453e]">Clinic name</span>
                <input
                  defaultValue="Bright Smile Dental Hospital"
                  className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2 focus:border-[#146c43] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#37453e]">Google Review link</span>
                <input
                  defaultValue="https://g.page/r/bright-smile-dental/review"
                  className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2 focus:border-[#146c43] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-[#37453e]">Meta WhatsApp Phone Number ID</span>
                <input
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
                onClick={() => setSavedNotice("Preview only: wire DATABASE_URL and ENCRYPTION_KEY to save securely.")}
                className="ts-button !py-2 !px-4 !text-xs"
              >
                Save settings
              </button>
              {savedNotice && <span className="text-xs text-[#54635c]">{savedNotice}</span>}
            </div>
          </section>
        )}
      </div>

      <WalkInBookingModal
        open={walkInOpen}
        doctors={DEMO_DOCTORS}
        onClose={() => setWalkInOpen(false)}
        onCreate={handleCreateWalkIn}
      />
    </div>
  );
}
