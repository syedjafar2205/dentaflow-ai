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
  "Lower left tooth hurts",
  "Talk to reception",
];

/**
 * Floating AI Receptionist widget grounded in clinic data.
 * Clearly labeled as a sample-clinic demo assistant.
 */
export function AiReceptionistWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      sender: "ai",
      text: "Ask about prices, hours, doctors, or tooth pain at Bright Smile Dental (sample clinic).",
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
      const data = (await res.json()) as {
        reply?: string;
        intent?: string;
        error?: string;
      };
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            sender: "ai",
            text:
              data.error ??
              "Could not answer right now. Your text is still in the box. Try again.",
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
          text: data.reply ?? "Could not answer right now.",
          intent: data.intent,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          sender: "ai",
          text: "Could not reach the receptionist service. Your text is still in the box. Try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-toast">
      {open ? (
        <div
          role="dialog"
          aria-label="AI receptionist"
          className="df-enter flex h-[440px] w-[340px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-card bg-surface shadow-lift"
        >
          <header className="flex items-center justify-between bg-accent px-4 py-3 text-accent-ink">
            <div>
              <p className="text-sm font-medium">AI receptionist</p>
              <p className="text-xs opacity-90">Demo assistant, sample clinic</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-input p-1.5 text-accent-ink hover:bg-accent-deep"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-2.5 overflow-y-auto bg-paper p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-input px-3 py-2 leading-relaxed ${
                    m.sender === "user"
                      ? "bg-accent text-accent-ink"
                      : "bg-surface text-ink"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-input bg-surface px-3 py-2 text-muted">
                  Checking clinic details…
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-rule bg-surface px-3 pt-2.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-pill bg-paper-2 px-2.5 py-1 text-xs text-ink-2 whitespace-nowrap transition-colors duration-150 hover:bg-paper-3 hover:text-ink"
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
            className="flex items-center gap-2 bg-surface p-3"
          >
            <label htmlFor="ai-widget-input" className="sr-only">
              Ask about prices, hours, or pain
            </label>
            <input
              id="ai-widget-input"
              name="question"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about prices, hours, pain"
              className="df-input df-input-app flex-1"
            />
            <button
              type="submit"
              disabled={loading}
              className="df-btn df-btn-primary df-btn-app !px-3"
              aria-label="Send message"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="df-btn df-btn-primary shadow-lift"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Ask receptionist</span>
        </button>
      )}
    </div>
  );
}
