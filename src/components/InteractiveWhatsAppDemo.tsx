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
  { id: "checkup", name: "Checkup and cleaning", duration: "30 min", price: 800 },
  { id: "whitening", name: "Teeth whitening", duration: "60 min", price: 4500 },
  { id: "filling", name: "Dental filling", duration: "45 min", price: 1500 },
  { id: "rct", name: "Root canal check", duration: "45 min", price: 500 },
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
  { time: "10:00", taken: false },
  { time: "11:30", taken: true },
  { time: "14:00", taken: false },
  { time: "16:30", taken: false },
  { time: "18:00", taken: true },
];

function parseDemoPain(text: string): {
  hasPain: boolean;
  severity: "none" | "mild" | "severe";
  location: string | null;
} {
  const lower = text.toLowerCase();
  if (!lower.trim() || /^(no|none|nope|fine|just checkup)/.test(lower.trim())) {
    return { hasPain: false, severity: "none", location: null };
  }
  const severe = /(severe|swelling|swollen|bleeding|throbbing|can't sleep|intense)/.test(
    lower
  );
  const locMatch = lower.match(/(lower|upper)\s+(left|right)|left|right|molar|gum/);
  return {
    hasPain: true,
    severity: severe ? "severe" : "mild",
    location: locMatch ? locMatch[0] : null,
  };
}

/**
 * Interactive booking demo pairing patient WhatsApp (source)
 * directly beside the clinic chair board (result).
 */
export function InteractiveWhatsAppDemo() {
  const [step, setStep] = useState<DemoStep>("welcome");
  const [service, setService] = useState(SERVICES[0]);
  const [doctor, setDoctor] = useState(DOCTORS[0]);
  const [day, setDay] = useState(DAYS[1]);
  const [slot, setSlot] = useState("16:30");
  const [painInput, setPainInput] = useState("Yes, throbbing pain in lower left tooth");
  const [triage, setTriage] = useState<{
    hasPain: boolean;
    severity: "none" | "mild" | "severe";
    location: string | null;
  }>({
    hasPain: false,
    severity: "none",
    location: null,
  });

  const reset = () => {
    setStep("welcome");
    setService(SERVICES[0]);
    setDoctor(DOCTORS[0]);
    setDay(DAYS[1]);
    setSlot("16:30");
    setTriage({ hasPain: false, severity: "none", location: null });
  };

  const submitTriage = (note?: string) => {
    const text = note ?? painInput;
    setPainInput(text);
    setTriage(parseDemoPain(text));
    setStep("payment");
  };

  const isBooked = step === "confirmed";
  const isReady = step === "payment";
  const isHandoff = step === "handoff";

  return (
    <div className="df-plastic df-plastic-warm p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Source: Patient WhatsApp */}
        <div className="flex flex-col rounded-card bg-surface p-5 shadow-card lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <div>
              <p className="text-sm font-medium text-ink">Bright Smile Dental</p>
              <p className="text-xs text-muted">
                Patient WhatsApp, sample clinic demo
              </p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="df-btn df-btn-app"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Restart</span>
            </button>
          </div>

          <div className="flex-1 space-y-3 min-h-[360px]">
            <div className="flex justify-end">
              <div className="rounded-input bg-accent-soft px-3.5 py-2 text-sm text-ink">
                Hi
              </div>
            </div>

            <div className="max-w-[92%] space-y-2.5 rounded-input bg-paper p-4 text-sm">
              <p className="text-ink">
                Welcome to <strong>Bright Smile Dental</strong>. How can we help?
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep("service")}
                  className="df-btn df-btn-primary df-btn-app"
                >
                  Book appointment
                </button>
                <button
                  type="button"
                  onClick={() => setStep("handoff")}
                  className="df-btn df-btn-app"
                >
                  Talk to reception
                </button>
              </div>
            </div>

            {step === "service" && (
              <div className="df-enter rounded-input bg-paper p-4">
                <p className="mb-2 text-sm font-medium text-ink">
                  Choose a treatment
                </p>
                <div className="divide-y divide-rule">
                  {SERVICES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setService(s);
                        setStep("doctor");
                      }}
                      className="flex w-full items-center justify-between py-2.5 text-left text-sm transition-colors duration-150 hover:text-accent-deep"
                    >
                      <span>
                        <span className="font-medium text-ink">{s.name}</span>
                        <span className="df-label-mono block text-muted">
                          {s.duration}
                        </span>
                      </span>
                      <span className="df-mono text-sm font-medium text-ink">
                        ₹{s.price}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === "doctor" && (
              <div className="df-enter rounded-input bg-paper p-4">
                <p className="mb-2 text-sm font-medium text-ink">
                  Pick a dentist for {service.name}
                </p>
                <div className="divide-y divide-rule">
                  {DOCTORS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDoctor(d);
                        setStep("slot");
                      }}
                      className="flex w-full items-center justify-between py-2.5 text-left text-sm transition-colors duration-150 hover:text-accent-deep"
                    >
                      <span>
                        <span className="font-medium text-ink">{d.name}</span>
                        <span className="block text-xs text-muted">
                          {d.role}, {d.chair}
                        </span>
                      </span>
                      <span className="df-label-mono inline-flex items-center gap-1 text-ink-2">
                        <Star
                          className="h-3.5 w-3.5 text-caution"
                          aria-hidden="true"
                        />
                        {d.rating}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === "slot" && (
              <div className="df-enter space-y-3 rounded-input bg-paper p-4">
                <p className="text-sm font-medium text-ink">
                  Open times with {doctor.name} (IST)
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {DAYS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDay(d)}
                      className={`min-h-[38px] rounded-input px-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                        day.id === d.id
                          ? "bg-accent text-accent-ink"
                          : "bg-surface text-ink-2 hover:bg-paper-3"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {SLOTS.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      disabled={s.taken}
                      onClick={() => {
                        setSlot(s.time);
                        setStep("triage");
                      }}
                      className={`df-mono min-h-[40px] rounded-input px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                        s.taken
                          ? "bg-paper-2 text-muted line-through"
                          : "bg-surface text-ink hover:bg-accent-soft"
                      }`}
                    >
                      {s.taken ? `${s.time} taken` : s.time}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === "triage" && (
              <div className="df-enter space-y-3 rounded-input bg-paper p-4">
                <p className="text-sm text-ink">
                  Selected{" "}
                  <strong className="df-mono">
                    {day.label}, {slot}
                  </strong>{" "}
                  with {doctor.name}. Any pain, swelling, or bleeding now?
                </p>
                <label htmlFor="demo-pain-note" className="sr-only">
                  Pain note
                </label>
                <input
                  id="demo-pain-note"
                  type="text"
                  value={painInput}
                  onChange={(e) => setPainInput(e.target.value)}
                  className="df-input df-input-app"
                  placeholder="Describe any pain or type No"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => submitTriage()}
                    className="df-btn df-btn-primary df-btn-app"
                  >
                    Send pain note
                  </button>
                  <button
                    type="button"
                    onClick={() => submitTriage("No pain, just a routine checkup")}
                    className="df-btn df-btn-app"
                  >
                    No pain
                  </button>
                </div>
              </div>
            )}

            {step === "payment" && (
              <div className="df-enter space-y-3 rounded-input bg-paper p-4">
                <p className="text-sm text-ink">
                  {triage.hasPain ? (
                    <>
                      Noted for {doctor.name}:{" "}
                      <strong className="text-urgent">
                        {triage.severity} pain
                        {triage.location ? ` (${triage.location})` : ""}
                      </strong>
                      .
                    </>
                  ) : (
                    <>Noted: no pain reported.</>
                  )}
                </p>
                <dl className="space-y-1.5 border-y border-rule py-2.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-muted">{service.name}</dt>
                    <dd className="df-mono font-medium text-ink">
                      ₹{service.price}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Payment</dt>
                    <dd className="font-medium text-accent-deep">
                      Cash or UPI at clinic
                    </dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setStep("confirmed")}
                    className="df-btn df-btn-primary df-btn-app"
                  >
                    Confirm booking
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("handoff")}
                    className="df-btn df-btn-app"
                  >
                    Talk to reception
                  </button>
                </div>
              </div>
            )}

            {step === "confirmed" && (
              <div className="df-enter space-y-1.5 rounded-input bg-accent-soft p-4 text-sm text-ink">
                <p className="inline-flex items-center gap-1.5 font-medium text-accent-deep">
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Booking confirmed</span>
                  <span className="df-mono">#DN-1042</span>
                </p>
                <p>
                  {service.name} with {doctor.name}
                </p>
                <p className="df-label-mono text-ink-2">
                  {day.label}, {slot} IST. Pay ₹{service.price} at clinic.
                </p>
              </div>
            )}

            {step === "handoff" && (
              <div className="df-enter space-y-1.5 rounded-input bg-caution-soft p-4 text-sm text-ink">
                <p className="font-medium text-caution">Reception notified</p>
                <p className="text-xs text-ink-2">
                  Automated replies pause until staff select Resume AI.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Result: Matched Chair Board */}
        <div className="flex flex-col rounded-card bg-ink p-5 text-paper shadow-card lg:col-span-6">
          <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-ink-line pb-3">
            <div>
              <p className="text-sm font-medium text-paper">Reception board</p>
              <p className="text-xs text-ink-muted">
                {doctor.name}, {doctor.chair}, {day.label}
              </p>
            </div>
            <span className="df-label-mono text-ink-muted">
              {isBooked
                ? "Slot locked"
                : isReady
                ? "Ready to confirm"
                : isHandoff
                ? "AI paused"
                : "Waiting"}
            </span>
          </div>

          <div className="flex-1 space-y-4">
            {isBooked && (
              <div
                role="status"
                className="df-enter rounded-input bg-accent px-4 py-3 text-xs font-medium text-accent-ink"
              >
                New booking{" "}
                <span className="df-mono">#DN-1042</span> for {day.label} at{" "}
                <span className="df-mono">{slot}</span>. {service.name}, pay ₹
                {service.price} at clinic.
              </div>
            )}

            <div
              className={`rounded-input p-5 transition-colors duration-200 ${
                isBooked
                  ? "bg-surface text-ink"
                  : isReady
                  ? "bg-ink-surface text-paper"
                  : isHandoff
                  ? "bg-caution-soft text-ink"
                  : "border border-dashed border-ink-line text-ink-muted"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="df-mono font-medium">{slot} IST</span>
                <span>
                  {isBooked
                    ? "Confirmed"
                    : isReady
                    ? "Ready to confirm"
                    : isHandoff
                    ? "Needs staff reply"
                    : "Open slot"}
                </span>
              </div>

              {isBooked || isReady ? (
                <div className="mt-3 space-y-2">
                  <p className="font-display text-xl font-bold">
                    {service.name}
                  </p>
                  <p
                    className={`text-xs ${
                      isBooked ? "text-muted" : "text-ink-muted"
                    }`}
                  >
                    {doctor.name}, booked on WhatsApp
                  </p>
                  {triage.hasPain && (
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-medium ${
                        triage.severity === "severe"
                          ? "bg-urgent text-urgent-ink"
                          : "bg-caution-soft text-caution"
                      }`}
                    >
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Pain{triage.location ? `: ${triage.location}` : ""}
                      </span>
                    </div>
                  )}
                </div>
              ) : isHandoff ? (
                <p className="mt-2 text-sm text-ink">
                  Patient asked for reception. Chat moved to the live inbox with AI paused.
                </p>
              ) : (
                <p className="mt-2 text-sm">
                  Select a treatment on the left to watch this chair update.
                </p>
              )}
            </div>

            <dl className="divide-y divide-ink-line pt-2 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-paper">
                  <span className="df-mono mr-3 text-ink-muted">10:00</span>
                  Aarav Mehta, Cleaning
                </dt>
                <dd className="text-ink-muted">Done</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-paper">
                  <span className="df-mono mr-3 text-ink-muted">11:30</span>
                  Rajesh Patel, Filling
                </dt>
                <dd className="text-accent-soft">In chair</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-paper">
                  <span className="df-mono mr-3 text-ink-muted">18:00</span>
                  Ananya Iyer, Braces
                </dt>
                <dd className="text-ink-muted">Confirmed</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
