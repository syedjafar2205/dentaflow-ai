"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

interface ClinicLoginFormProps {
  slug: string;
  clinicName: string;
  city: string;
  state: string;
}

export function ClinicLoginForm({
  slug,
  clinicName,
  city,
  state,
}: ClinicLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, clinicSlug: slug }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error ?? "Sign in failed. Check your email and password.");
        return;
      }
      router.push(data.redirectTo ?? "/dashboard");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="df-hero-surface flex min-h-[100dvh] flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm space-y-6 rounded-card bg-surface p-7 shadow-lift">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-input bg-paper-2 px-2.5 py-1 font-mono text-xs text-muted">
            /c/{slug}
          </span>
          <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-ink">{clinicName}</h1>
          <p className="text-sm text-muted">
            {city}, {state} — Staff sign-in for your clinic board and inbox.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ink-2">Work email</span>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yourhospital.in"
              className="df-input"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ink-2">Password</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="df-input"
            />
          </label>

          <p
            role="alert"
            className={`min-h-[1lh] text-xs font-medium ${
              error ? "text-urgent" : "text-transparent"
            }`}
          >
            {error ?? " "}
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="df-btn df-btn-primary w-full"
          >
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="text-center text-xs text-muted">
          Powered by DentaFlow AI
        </p>
      </div>
    </main>
  );
}
