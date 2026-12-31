"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, RotateCcw, Star } from "lucide-react";

type DemoStep =
  | "welcome"
  | "service"
  | "doctor"
  | "slot"
  | "triage"
  | "payment"
  | "confirmed"
  | "handoff";

const SERVICES = [
  { id: "checkup", name: "Checkup + cleaning", duration: "30 min", price: 800, deposit: 200 },
  { id: "whitening", name: "Teeth whitening", duration: "60 min", price: 4500, deposit: 500 },
  { id: "filling", name: "Dental filling", duration: "45 min", price: 1500, deposit: 300 },
  { id: "rct", name: "Root canal check", duration: "45 min", price: 500, deposit: 200 },
];

const DOCTORS = [
  { id: "sara", name: "Dr. Sara Malik", role: "General Dentist", rating: "4.9", chair: "Chair 1" },
  { id: "omar", name: "Dr. Omar Khan", role: "Orthodontist", rating: "4.8", chair: "Chair 2" },
  { id: "priya", name: "Dr. Priya Nair", role: "Endodontist", rating: "4.9", chair: "Chair 3" },
];

const DAYS = [
  { id: "mon", label: "Mon 4" },
  { id: "tue", label: "Tue 5" },
  { id: "wed", label: "Wed 6" },
  { id: "thu", label: "Thu 7" },
];

const SLOTS = [
  { time: "10:00 AM", taken: false },
  { time: "11:30 AM", taken: true },
  { time: "2:00 PM", taken: false },
  { time: "4:30 PM", taken: false },
  { time: "6:00 PM", taken: true },
];

function parseDemoPain(text: string): { hasPain: boolean; severity: "none" | "mild" | "severe"; location: string | null } {
  const lower = text.toLowerCase();
  if (!lower.trim() || /^(no|none|nope|fine|just checkup)/.test(lower.trim())) {
    return { hasPain: false, severity: "none", location: null };
  }
  const severe = /(severe|swelling|swollen|bleeding|throbbing|can't sleep|intense)/.test(lower);
  const locMatch = lower.match(/(lower|upper)\s+(left|right)|left|right|molar|gum/);
  return {
    hasPain: true,
    severity: severe ? "severe" : "mild",
    location: locMatch ? locMatch[0] : null,
  };
}

/**
 * Interactive Afterimage demo pairing the patient's WhatsApp thread (Source)
 * directly against the clinic's live Chair Board (Result).
 * Clearly labeled as a scripted demo using sample clinic data.
 */
export function InteractiveWhatsAppDemo() {
  const [step, setStep] = useState<DemoStep>("welcome");
  const [service, setService] = useState(SERVICES[0]);
  const [doctor, setDoctor] = useState(DOCTORS[0]);
  const [day, setDay] = useState(DAYS[1]);
  const [slot, setSlot] = useState("4:30 PM");
  const [painInput, setPainInput] = useState("Yes, throbbing pain in lower left tooth");
  const [triage, setTriage] = useState<{ hasPain: boolean; severity: "none" | "mild" | "severe"; location: string | null }>({
    hasPain: false,
    severity: "none",
    location: null,
  });
  const [paymentChoice, setPaymentChoice] = useState<"upi" | "clinic" | null>(null);

  const reset = () => {
    setStep("welcome");
    setService(SERVICES[0]);
    setDoctor(DOCTORS[0]);
    setDay(DAYS[1]);
    setSlot("4:30 PM");
    setTriage({ hasPain: false, severity: "none", location: null });
    setPaymentChoice(null);
  };

  const submitTriage = (note?: string) => {
    const text = note ?? painInput;
    setPainInput(text);
    setTriage(parseDemoPain(text));
    setStep("payment");
  };

  const isBooked = step === "confirmed";
  const isHold = step === "payment";
  const isHandoff = step === "handoff";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-[#d7ddd7] lg:bg-white">
      {/* LEFT: Source — Patient WhatsApp View */}
      <div className="flex flex-col rounded-2xl border border-[#d7ddd7] bg-white lg:col-span-6 lg:rounded-none lg:border-0 lg:border-r">
        <div className="flex items-center justify-between border-b border-[#e6ebe6] bg-[#f7faf7] px-5 py-3.5">
          <div>
            <p className="text-sm font-semibold text-[#111816]">Bright Smile Dental</p>
            <p className="text-xs text-[#54635c]">
              Patient WhatsApp · Interactive demo (sample clinic)
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d7ddd7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#37453e] hover:bg-[#f0f3ef]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart demo
          </button>
        </div>

        <div className="flex-1 space-y-4 bg-[#eef2ed] p-5 min-h-[410px]">
          {/* Patient Hi */}
          <div className="flex justify-end">
            <div className="rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-3.5 py-2 text-sm text-[#111816] shadow-sm">
              Hi
            </div>
          </div>

          {/* Step: Welcome */}
          <div className="max-w-[92%] space-y-2 rounded-2xl rounded-tl-sm bg-white p-4 text-sm shadow-sm">
            <p className="text-[#111816]">
              Welcome to <strong>Bright Smile Dental</strong>. How can we help today?
            </p>
            <div className="flex flex-col gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setStep("service")}
                className="w-full rounded-lg border border-[#d7ddd7] px-3 py-2 text-left text-sm font-medium text-[#146c43] hover:bg-[#f0f7f2]"
              >
                Book appointment
              </button>
              <button
                type="button"
                onClick={() => setStep("handoff")}
                className="w-full rounded-lg border border-[#d7ddd7] px-3 py-2 text-left text-sm font-medium text-[#37453e] hover:bg-[#f5f7f4]"
              >
                Talk to reception
              </button>
            </div>
          </div>

          {/* Step: Service */}
          {step === "service" && (
            <div className="animate-modal-enter max-w-[94%] rounded-2xl bg-white p-4 shadow-sm">
              <p className="mb-2.5 text-sm font-medium text-[#111816]">Choose a treatment</p>
              <div className="divide-y divide-[#eef1ee]">
                {SERVICES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setService(s);
                      setStep("doctor");
                    }}
                    className="flex w-full items-center justify-between py-2.5 text-left text-sm hover:text-[#146c43]"
                  >
                    <span>
                      <span className="font-medium text-[#111816]">{s.name}</span>
                      <span className="block text-xs text-[#607069]">{s.duration}</span>
                    </span>
                    <span className="text-sm font-medium text-[#111816]">₹{s.price}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step: Doctor */}
          {step === "doctor" && (
            <div className="animate-modal-enter max-w-[94%] rounded-2xl bg-white p-4 shadow-sm">
              <p className="mb-2.5 text-sm font-medium text-[#111816]">
                Pick a dentist for {service.name}
              </p>
              <div className="divide-y divide-[#eef1ee]">
                {DOCTORS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDoctor(d);
                      setStep("slot");
                    }}
                    className="flex w-full items-center justify-between py-2.5 text-left text-sm hover:text-[#146c43]"
                  >
                    <span>
                      <span className="font-medium text-[#111816]">{d.name}</span>
                      <span className="block text-xs text-[#607069]">
                        {d.role} · {d.chair}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#37453e]">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {d.rating}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step: Slot */}
          {step === "slot" && (
            <div className="animate-modal-enter max-w-[96%] rounded-2xl bg-white p-4 shadow-sm space-y-3">
              <p className="text-sm font-medium text-[#111816]">
                Open slots with {doctor.name} (IST)
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {DAYS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDay(d)}
                    className={`rounded-lg px-2 py-1.5 text-xs font-medium ${
                      day.id === d.id
                        ? "bg-[#146c43] text-white"
                        : "bg-[#f3f6f2] text-[#37453e] hover:bg-[#e5ebe4]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SLOTS.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={s.taken}
                    onClick={() => {
                      setSlot(s.time);
                      setStep("triage");
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                      s.taken
                        ? "cursor-not-allowed border-[#e5e9e5] bg-[#f4f5f4] text-[#9aa59f] line-through"
                        : "border-[#146c43]/30 bg-white text-[#111816] hover:border-[#146c43] hover:bg-[#f0f7f2]"
                    }`}
                  >
                    {s.taken ? `${s.time} taken` : s.time}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step: Pain triage */}
          {step === "triage" && (
            <div className="animate-modal-enter max-w-[96%] rounded-2xl bg-white p-4 shadow-sm space-y-3">
              <p className="text-sm text-[#111816]">
                Got it: <strong>{day.label} at {slot}</strong> with {doctor.name}. Are you
                having any pain, swelling, or bleeding right now?
              </p>
              <input
                type="text"
                value={painInput}
                onChange={(e) => setPainInput(e.target.value)}
                className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2 text-sm text-[#111816] focus:border-[#146c43] focus:outline-none"
                placeholder="Describe any pain or type No"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => submitTriage()}
                  className="ts-button !py-2 !px-3.5 !text-xs"
                >
                  Send pain note
                </button>
                <button
                  type="button"
                  onClick={() => submitTriage("No pain, just a routine checkup")}
                  className="ts-button-secondary !py-2 !px-3.5 !text-xs"
                >
                  No pain
                </button>
              </div>
            </div>
          )}

          {/* Step: Payment choice */}
          {step === "payment" && (
            <div className="animate-modal-enter max-w-[96%] rounded-2xl bg-white p-4 shadow-sm space-y-3">
              <p className="text-sm text-[#111816]">
                {triage.hasPain ? (
                  <>
                    Noted for {doctor.name}:{" "}
                    <strong className="text-[#b91c1c]">
                      {triage.severity} pain{triage.location ? ` (${triage.location})` : ""}
                    </strong>
                    .
                  </>
                ) : (
                  <>Noted: no pain reported.</>
                )}
              </p>
              <div className="rounded-xl border border-[#e3e8e3] bg-[#f8faf7] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#54635c]">{service.name}</span>
                  <span className="font-medium text-[#111816]">₹{service.price}</span>
                </div>
                <div className="flex justify-between border-t border-[#e3e8e3] pt-1">
                  <span className="text-[#54635c]">Payment method</span>
                  <span className="font-medium text-[#146c43]">Pay at clinic (Cash / UPI)</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentChoice("clinic");
                    setStep("confirmed");
                  }}
                  className="ts-button !py-2 !px-3 !text-xs"
                >
                  Confirm booking
                </button>
                <button
                  type="button"
                  onClick={() => setStep("handoff")}
                  className="ts-button-secondary !py-2 !px-3 !text-xs"
                >
                  Talk to reception
                </button>
              </div>
            </div>
          )}

          {/* Step: Confirmed */}
          {step === "confirmed" && (
            <div className="animate-modal-enter max-w-[96%] rounded-2xl border border-[#146c43]/25 bg-white p-4 shadow-sm space-y-1.5 text-sm">
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#146c43]">
                <Check className="h-4 w-4" />
                Booking confirmed (#DN-1042)
              </p>
              <p className="text-[#111816]">
                {service.name} with {doctor.name}
              </p>
              <p className="text-xs text-[#54635c]">
                {day.label} at {slot} IST ·{" "}
                {paymentChoice === "upi"
                  ? `₹${service.deposit} UPI deposit received`
                  : `Pay ₹${service.price} at clinic`}
              </p>
            </div>
          )}

          {/* Step: Human handoff */}
          {step === "handoff" && (
            <div className="animate-modal-enter max-w-[96%] rounded-2xl border border-amber-300 bg-white p-4 shadow-sm space-y-1.5 text-sm">
              <p className="font-semibold text-[#111816]">Reception notified</p>
              <p className="text-xs text-[#54635c]">
                Automated replies are paused for this chat. A staff member will answer
                here until they resume automation.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Result — Matched Reception Chair Board */}
      <div className="flex flex-col rounded-2xl border border-[#d7ddd7] bg-[#111816] text-white lg:col-span-6 lg:rounded-none lg:border-0">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <p className="text-sm font-semibold text-white">Reception board</p>
            <p className="text-xs text-white/60">
              {doctor.name} · {doctor.chair} · {day.label}
            </p>
          </div>
          <span className="text-xs text-white/70">
            {isBooked ? "Slot locked" : isHold ? "Held 10 min" : isHandoff ? "AI paused" : "Waiting"}
          </span>
        </div>

        <div className="flex-1 space-y-4 p-5 min-h-[410px]">
          {isBooked && (
            <div className="animate-toast-in rounded-xl border border-emerald-400/30 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-100">
              New booking #DN-1042 · {day.label} {slot} · {service.name} ·{" "}
              {paymentChoice === "upi" ? `₹${service.deposit} paid` : "Pay at clinic"}
            </div>
          )}

          {/* Featured slot matching the selected WhatsApp time */}
          <div
            className={`rounded-xl border p-4 transition-all ${
              isBooked
                ? "border-emerald-400/40 bg-white text-[#111816]"
                : isHold
                ? "border-amber-400/50 bg-white/10 text-white"
                : isHandoff
                ? "border-amber-400/50 bg-amber-950/40 text-amber-50"
                : "border-dashed border-white/20 bg-white/[0.03] text-white/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold">{slot}</span>
              <span>
                {isBooked
                  ? paymentChoice === "upi"
                    ? "Deposit paid"
                    : "Confirmed"
                  : isHold
                  ? "Pending UPI deposit"
                  : isHandoff
                  ? "Needs human reply"
                  : "Open slot"}
              </span>
            </div>

            {isBooked || isHold ? (
              <div className="mt-3 space-y-2">
                <p className={`text-base font-semibold ${isBooked ? "text-[#111816]" : "text-white"}`}>
                  {service.name}
                </p>
                <p className={`text-xs ${isBooked ? "text-[#54635c]" : "text-white/70"}`}>
                  {doctor.name} · Booked on WhatsApp
                </p>
                {triage.hasPain && (
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                      triage.severity === "severe"
                        ? "bg-[#b91c1c] text-white"
                        : "bg-amber-500 text-white"
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>
                      Pain{triage.location ? ` · ${triage.location}` : ""}
                    </span>
                  </div>
                )}
              </div>
            ) : isHandoff ? (
              <p className="mt-2 text-sm">
                Patient tapped Talk to reception. Chat moved to the live inbox with AI paused.
              </p>
            ) : (
              <p className="mt-2 text-sm">
                Pick a treatment on the left to watch this chair update immediately.
              </p>
            )}
          </div>

          {/* Surrounding day context */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between rounded-lg bg-white/[0.06] px-3.5 py-2.5 text-xs">
              <span className="text-white/80">10:00 AM · Aarav Mehta · Cleaning</span>
              <span className="text-white/50">Done</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white/[0.06] px-3.5 py-2.5 text-xs">
              <span className="text-white/80">11:30 AM · Rajesh Patel · Filling</span>
              <span className="text-emerald-300">In chair</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white/[0.06] px-3.5 py-2.5 text-xs">
              <span className="text-white/80">6:00 PM · Ananya Iyer · Braces</span>
              <span className="text-white/50">Confirmed</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
