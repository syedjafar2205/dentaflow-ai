export type AppointmentStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "DEPOSIT_PAID"
  | "IN_CHAIR"
  | "COMPLETED"
  | "NO_SHOW"
  | "CANCELLED"
  | "EXPIRED";

export type TriageSeverity = "NONE" | "MILD" | "SEVERE";

export interface DashboardDoctor {
  id: string;
  name: string;
  chairLabel: string;
  specialization: string;
}

export interface DashboardAppointment {
  id: string;
  bookingCode: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  serviceName: string;
  durationMins: number;
  slotStartIso: string;
  timeLabelIst: string;
  priceInr: number;
  depositAmountInr: number;
  status: AppointmentStatus;
  source: "WHATSAPP" | "WALK_IN" | "DASHBOARD";
  triageHasPain: boolean;
  triageSeverity: TriageSeverity;
  triageLocation: string | null;
  triageSummary: string | null;
  triageRawNote: string | null;
}

export interface InboxMessage {
  id: string;
  senderKind: "PATIENT" | "AI" | "STAFF" | "SYSTEM";
  body: string;
  timeLabel: string;
}

export interface DashboardConversation {
  id: string;
  patientName: string;
  waPhone: string;
  aiPaused: boolean;
  pausedReason: string | null;
  unreadCount: number;
  lastMessageText: string;
  lastMessageTime: string;
  state: string;
  hasSeverePain?: boolean;
  messages: InboxMessage[];
}

export interface AnalyticsSummary {
  bookingsToday: number;
  bookingsMonth: number;
  depositsCollectedInr: number;
  noShowRatePct: number;
  aiHandledPct: number;
}
