"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";

export default function LoginPage() {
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
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Sign in failed. Check your credentials.");
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f5f7f4] px-4 py-12">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-[#d7ddd7] bg-white p-7 shadow-sm">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#54635c] hover:text-[#111816]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to site
          </Link>
          <Lock className="h-4 w-4 text-[#146c43]" />
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-medium tracking-tight text-[#111816]">
            Sign in to DentaFlow AI
          </h1>
          <p className="text-sm text-[#54635c]">
            Access your clinic&apos;s chair board, inbox, and settings.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-1 text-xs font-medium text-[#37453e]">
            <span>Work email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="desk@yourclinic.in"
              className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2.5 text-sm text-[#111816] focus:border-[#146c43] focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-[#37453e]">
            <span>Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-lg border border-[#cfd6cf] px-3 py-2.5 text-sm text-[#111816] focus:border-[#146c43] focus:outline-none"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="ts-button w-full">
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="text-center text-xs text-[#607069]">
          Just exploring?{" "}
          <Link href="/dashboard" className="font-medium text-[#146c43] hover:underline">
            Preview the clinic board
          </Link>
        </p>
      </div>
    </div>
  );
}
