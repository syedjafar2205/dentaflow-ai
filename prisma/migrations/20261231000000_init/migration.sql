-- DentaFlow AI Initial Migration
-- Enforces strict multi-tenancy, foreign keys, and atomic double-booking prevention.

-- Create Enums
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR');
CREATE TYPE "AppointmentStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'DEPOSIT_PAID', 'IN_CHAIR', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'EXPIRED');
CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED');
CREATE TYPE "PaymentMethod" AS ENUM ('UPI_LINK', 'PAY_AT_CLINIC', 'CASH', 'CARD');
CREATE TYPE "TriageSeverity" AS ENUM ('NONE', 'MILD', 'SEVERE');
CREATE TYPE "ConversationState" AS ENUM (
  'WELCOME',
  'PRICES_TIMINGS',
  'SELECT_SERVICE',
  'SELECT_DOCTOR',
  'SELECT_DATE',
  'SELECT_SLOT',
  'PAIN_TRIAGE',
  'PAYMENT_CHOICE',
  'AWAITING_PAYMENT',
  'CONFIRMED',
  'RESCHEDULE_SELECT_DATE',
  'RESCHEDULE_SELECT_SLOT',
  'HUMAN_HANDOFF'
);
CREATE TYPE "MessageDirection" AS ENUM ('INBOUND', 'OUTBOUND');
CREATE TYPE "MessageType" AS ENUM ('TEXT', 'INTERACTIVE_BUTTON', 'INTERACTIVE_LIST', 'TEMPLATE', 'SYSTEM');
CREATE TYPE "SenderKind" AS ENUM ('PATIENT', 'AI', 'STAFF', 'SYSTEM');
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED');

-- CreateTable: clinics
CREATE TABLE "clinics" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "address" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "google_maps_url" TEXT,
  "google_review_url" TEXT,
  "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  "working_hours_json" JSONB NOT NULL,
  "holidays_json" JSONB NOT NULL DEFAULT '[]',
  "chair_count" INTEGER NOT NULL DEFAULT 2,
  "booking_counter" INTEGER NOT NULL DEFAULT 1000,
  "subscription_status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIAL',
  "wa_phone_number_id" TEXT,
  "wa_business_account_id" TEXT,
  "wa_access_token_encrypted" TEXT,
  "razorpay_key_id" TEXT,
  "razorpay_key_secret_encrypted" TEXT,
  "reminder_template_name" TEXT NOT NULL DEFAULT 'appointment_reminder_24h',
  "recall_template_name" TEXT NOT NULL DEFAULT 'dental_recall_6m',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "clinics_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "clinics_slug_key" ON "clinics"("slug");
CREATE UNIQUE INDEX "clinics_wa_phone_number_id_key" ON "clinics"("wa_phone_number_id");
CREATE INDEX "clinics_is_active_idx" ON "clinics"("is_active");

-- CreateTable: doctors
CREATE TABLE "doctors" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "qualification" TEXT NOT NULL DEFAULT 'BDS',
  "specialization" TEXT NOT NULL DEFAULT 'General Dentistry',
  "chair_label" TEXT,
  "rating" DOUBLE PRECISION NOT NULL DEFAULT 4.8,
  "service_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "slot_buffer_mins" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "doctors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "doctors_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "doctors_clinic_id_is_active_idx" ON "doctors"("clinic_id", "is_active");

-- CreateTable: users
CREATE TABLE "users" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT,
  "password_hash" TEXT NOT NULL,
  "role" "Role" NOT NULL,
  "doctor_id" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "last_login_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "users_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_doctor_id_key" ON "users"("doctor_id");
CREATE INDEX "users_clinic_id_role_idx" ON "users"("clinic_id", "role");

-- CreateTable: doctor_schedules
CREATE TABLE "doctor_schedules" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "doctor_id" TEXT NOT NULL,
  "day_of_week" INTEGER NOT NULL,
  "start_time" TEXT NOT NULL,
  "end_time" TEXT NOT NULL,
  "break_start" TEXT,
  "break_end" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "doctor_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "doctor_schedules_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "doctor_schedules_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "doctor_schedules_doctor_id_day_of_week_key" ON "doctor_schedules"("doctor_id", "day_of_week");
CREATE INDEX "doctor_schedules_clinic_id_doctor_id_idx" ON "doctor_schedules"("clinic_id", "doctor_id");

-- CreateTable: doctor_leaves
CREATE TABLE "doctor_leaves" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "doctor_id" TEXT NOT NULL,
  "leave_date" DATE NOT NULL,
  "start_time" TEXT,
  "end_time" TEXT,
  "reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "doctor_leaves_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "doctor_leaves_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "doctor_leaves_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "doctor_leaves_clinic_id_doctor_id_leave_date_idx" ON "doctor_leaves"("clinic_id", "doctor_id", "leave_date");

-- CreateTable: services
CREATE TABLE "services" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "duration_mins" INTEGER NOT NULL,
  "price_inr" INTEGER NOT NULL,
  "deposit_amount_inr" INTEGER NOT NULL DEFAULT 0,
  "aftercare_text" TEXT,
  "is_recall_eligible" BOOLEAN NOT NULL DEFAULT false,
  "recall_interval_days" INTEGER NOT NULL DEFAULT 180,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "services_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "services_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "services_clinic_id_is_active_sort_order_idx" ON "services"("clinic_id", "is_active", "sort_order");

-- CreateTable: patients
CREATE TABLE "patients" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT,
  "age" INTEGER,
  "gender" TEXT,
  "notes" TEXT,
  "last_visit_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "patients_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "patients_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "patients_clinic_id_phone_key" ON "patients"("clinic_id", "phone");
CREATE INDEX "patients_clinic_id_name_idx" ON "patients"("clinic_id", "name");

-- CreateTable: appointments
CREATE TABLE "appointments" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "booking_code" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "doctor_id" TEXT NOT NULL,
  "service_id" TEXT NOT NULL,
  "slot_start" TIMESTAMP(3) NOT NULL,
  "slot_end" TIMESTAMP(3) NOT NULL,
  "status" "AppointmentStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
  "price_inr" INTEGER NOT NULL,
  "deposit_amount_inr" INTEGER NOT NULL DEFAULT 0,
  "hold_expires_at" TIMESTAMP(3),
  "payment_method" "PaymentMethod",
  "source" TEXT NOT NULL DEFAULT 'WHATSAPP',
  "triage_has_pain" BOOLEAN NOT NULL DEFAULT false,
  "triage_severity" "TriageSeverity" NOT NULL DEFAULT 'NONE',
  "triage_location" TEXT,
  "triage_summary" TEXT,
  "triage_raw_note" TEXT,
  "reminder_sent_at" TIMESTAMP(3),
  "aftercare_sent_at" TIMESTAMP(3),
  "recall_scheduled_for" TIMESTAMP(3),
  "cancel_reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "appointments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "appointments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "appointments_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "appointments_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "appointments_clinic_id_booking_code_key" ON "appointments"("clinic_id", "booking_code");
CREATE INDEX "appointments_clinic_id_slot_start_idx" ON "appointments"("clinic_id", "slot_start");
CREATE INDEX "appointments_clinic_id_doctor_id_slot_start_idx" ON "appointments"("clinic_id", "doctor_id", "slot_start");
CREATE INDEX "appointments_clinic_id_status_hold_expires_at_idx" ON "appointments"("clinic_id", "status", "hold_expires_at");
CREATE INDEX "appointments_clinic_id_patient_id_idx" ON "appointments"("clinic_id", "patient_id");

-- ============================================================================
-- CRITICAL: Double-Booking Prevention Partial Unique Index
-- Guarantees at the PostgreSQL storage engine level that two concurrent
-- transactions can NEVER book the same (doctor_id, slot_start) while active.
-- Cancelled, Expired, Completed, and No-Show rows do NOT block re-booking.
-- ============================================================================
CREATE UNIQUE INDEX "appointments_active_doctor_slot_uidx"
  ON "appointments" ("doctor_id", "slot_start")
  WHERE "status" IN ('PENDING_PAYMENT', 'CONFIRMED', 'DEPOSIT_PAID', 'IN_CHAIR');

-- Sanity check: slot_end must always be after slot_start
ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_slot_range_chk" CHECK ("slot_end" > "slot_start");

-- CreateTable: payments
CREATE TABLE "payments" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "appointment_id" TEXT NOT NULL,
  "amount_inr" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "method" "PaymentMethod" NOT NULL DEFAULT 'UPI_LINK',
  "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
  "razorpay_payment_link_id" TEXT,
  "razorpay_payment_id" TEXT,
  "payment_link_url" TEXT,
  "paid_at" TIMESTAMP(3),
  "expires_at" TIMESTAMP(3),
  "raw_payload" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "payments_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "payments_razorpay_payment_link_id_key" ON "payments"("razorpay_payment_link_id");
CREATE UNIQUE INDEX "payments_razorpay_payment_id_key" ON "payments"("razorpay_payment_id");
CREATE INDEX "payments_clinic_id_appointment_id_idx" ON "payments"("clinic_id", "appointment_id");
CREATE INDEX "payments_clinic_id_status_idx" ON "payments"("clinic_id", "status");

-- CreateTable: conversations
CREATE TABLE "conversations" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "wa_phone" TEXT NOT NULL,
  "state" "ConversationState" NOT NULL DEFAULT 'WELCOME',
  "context_json" JSONB NOT NULL DEFAULT '{}',
  "ai_paused" BOOLEAN NOT NULL DEFAULT false,
  "paused_reason" TEXT,
  "paused_by_user_id" TEXT,
  "ai_handled" BOOLEAN NOT NULL DEFAULT true,
  "unread_count" INTEGER NOT NULL DEFAULT 0,
  "last_message_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_message_text" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "conversations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "conversations_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "conversations_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "conversations_clinic_id_wa_phone_key" ON "conversations"("clinic_id", "wa_phone");
CREATE INDEX "conversations_clinic_id_ai_paused_last_message_at_idx" ON "conversations"("clinic_id", "ai_paused", "last_message_at");

-- CreateTable: messages
CREATE TABLE "messages" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT NOT NULL,
  "conversation_id" TEXT NOT NULL,
  "wa_message_id" TEXT,
  "direction" "MessageDirection" NOT NULL,
  "sender_kind" "SenderKind" NOT NULL,
  "message_type" "MessageType" NOT NULL DEFAULT 'TEXT',
  "body" TEXT NOT NULL,
  "metadata_json" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "messages_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "messages_wa_message_id_key" ON "messages"("wa_message_id");
CREATE INDEX "messages_clinic_id_conversation_id_created_at_idx" ON "messages"("clinic_id", "conversation_id", "created_at");

-- CreateTable: webhook_events
CREATE TABLE "webhook_events" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT,
  "provider" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "event_type" TEXT NOT NULL,
  "payload_json" JSONB NOT NULL,
  "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "webhook_events_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "webhook_events_provider_event_id_key" ON "webhook_events"("provider", "event_id");
CREATE INDEX "webhook_events_clinic_id_provider_processed_at_idx" ON "webhook_events"("clinic_id", "provider", "processed_at");

-- CreateTable: audit_logs
CREATE TABLE "audit_logs" (
  "id" TEXT NOT NULL,
  "clinic_id" TEXT,
  "actor_user_id" TEXT,
  "actor_role" "Role",
  "action" TEXT NOT NULL,
  "entity_type" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "metadata_json" JSONB,
  "correlation_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_logs_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "audit_logs_clinic_id_created_at_idx" ON "audit_logs"("clinic_id", "created_at");
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");
