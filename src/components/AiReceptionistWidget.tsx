"use client";

import React, { useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";

interface ChatMsg {
  id: string;
  sender: "user" | "ai";
  text: string;
  intent?: string;
}

const QUICK_QUESTIONS = [
  "How much is cleaning?",
  "Are you open Sunday?",
  "My lower left tooth hurts",
  "Talk to reception",
];

/**
 * Floating AI Receptionist widget grounded in clinic data.
 * Clearly labeled as a demo assistant when running on sample clinic data.
 */
export function AiReceptionistWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      sender: "ai",
      text: "Hi, I'm the AI receptionist for Bright Smile Dental (sample clinic). Ask about prices, hours, doctors, or tooth pain.",
    },
  ]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMsg = { id: `u_${Date.now()}`, sender: "user", text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch("/api/ai-receptionist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = (await res.json()) as { reply?: string; intent?: string; error?: string };
      if (!res.ok) {
        // Keep typed input so user can retry immediately
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            sender: "ai",
            text: data.error ?? "Sorry, I could not answer that right now. Try again.",
          },
        ]);
        return;
      }
      setInput("");
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          sender: "ai",
          text: data.reply ?? "Sorry, I could not answer that right now.",
          intent: data.intent,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          sender: "ai",
          text: "Could not reach the receptionist service. Your message is still in the box—try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div
          role="dialog"
          aria-label="AI Receptionist"
          className="animate-modal-enter flex h-[440px] w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#cfd6cf] bg-white shadow-2xl"
        >
          <header className="flex items-center justify-between border-b border-[#e3e8e3] bg-[#146c43] px-4 py-3 text-white">
            <div>
              <p className="text-sm font-semibold">AI Receptionist</p>
              <p className="text-[11px] text-emerald-100">Demo assistant · sample clinic</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#f3f6f2] p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 leading-relaxed shadow-sm ${
                    m.sender === "user"
                      ? "rounded-tr-sm bg-[#146c43] text-white"
                      : "rounded-tl-sm bg-white text-[#111816]"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white px-3 py-2 text-[#607069] shadow-sm">
                  Checking clinic details...
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-[#e8ede8] bg-white px-3 pt-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full border border-[#d7ddd7] bg-[#f8faf7] px-2.5 py-1 text-[11px] text-[#37453e] hover:border-[#146c43] hover:text-[#146c43]"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about prices, hours, pain..."
              className="flex-1 rounded-lg border border-[#cfd6cf] px-3 py-2 text-xs text-[#111816] focus:border-[#146c43] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#146c43] text-white hover:bg-[#0f5635]"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ts-button shadow-lg"
        >
          <MessageCircle className="h-4 w-4" />
          Ask AI receptionist
        </button>
      )}
    </div>
  );
}
