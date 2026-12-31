"use client";

import React, { useState } from "react";
import { Bot, Send, UserCheck, AlertCircle } from "lucide-react";
import type { DashboardConversation } from "@/types/dashboard";

interface LiveInboxProps {
  conversations: DashboardConversation[];
  onToggleAi: (conversationId: string, nextAiPaused: boolean) => void | Promise<void>;
  onSendReply: (conversationId: string, body: string) => void | Promise<boolean>;
}

/**
 * Two-pane live WhatsApp inbox with unread counters and a prominent
 * [Take Over / Resume AI] toggle. Uses `content-visibility: auto` for smooth scrolling.
 */
export function LiveInbox({
  conversations,
  onToggleAi,
  onSendReply,
}: LiveInboxProps) {
  const [selectedId, setSelectedId] = useState<string>(conversations[0]?.id ?? "");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const active =
    conversations.find((c) => c.id === selectedId) ?? conversations[0] ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !active || sending) return;
    setSending(true);
    try {
      const ok = await onSendReply(active.id, trimmed);
      if (ok !== false) {
        setDraft("");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Live WhatsApp Inbox"
      className="grid h-[540px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-12"
    >
      {/* Left Pane: Conversation List */}
      <aside className="flex flex-col border-b border-slate-200 md:col-span-4 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">WhatsApp Inbox</h2>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
            {conversations.filter((c) => c.unreadCount > 0).length} unread
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {conversations.map((c) => {
            const isSelected = active?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`cv-auto flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors ${
                  isSelected ? "bg-emerald-50/70" : "hover:bg-slate-50"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-slate-900">
                      {c.patientName}
                    </span>
                    {c.aiPaused && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800">
                        Human
                      </span>
                    )}
                    {c.hasSeverePain && (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {c.lastMessageText}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[10px] text-slate-400">{c.lastMessageTime}</span>
                  {c.unreadCount > 0 && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                      {c.unreadCount}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Pane: Active Thread + AI Takeover Toggle */}
      <div className="flex flex-col md:col-span-8">
        {active ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{active.patientName}</h3>
                <p className="text-[11px] text-slate-500">
                  +{active.waPhone} · State: <span className="font-mono">{active.state}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleAi(active.id, !active.aiPaused)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold shadow-sm transition-transform active:scale-[0.98] ${
                  active.aiPaused
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-amber-500 text-white hover:bg-amber-600"
                }`}
              >
                {active.aiPaused ? (
                  <>
                    <Bot className="h-3.5 w-3.5" />
                    Resume AI
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    Take Over
                  </>
                )}
              </button>
            </header>

            {active.aiPaused && (
              <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] font-medium text-amber-800">
                <UserCheck className="h-3.5 w-3.5" />
                <span>
                  AI is paused ({active.pausedReason ?? "Manual takeover"}). Automated replies are stopped until you click Resume AI.
                </span>
              </div>
            )}

            <div className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50/70 p-4">
              {active.messages.map((m) => {
                const isPatient = m.senderKind === "PATIENT";
                return (
                  <div
                    key={m.id}
                    className={`cv-auto flex ${isPatient ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs shadow-sm ${
                        isPatient
                          ? "rounded-tl-sm bg-white text-slate-800 border border-slate-200/80"
                          : m.senderKind === "STAFF"
                          ? "rounded-tr-sm bg-slate-900 text-white"
                          : "rounded-tr-sm bg-emerald-600 text-white"
                      }`}
                    >
                      <p className="mb-0.5 text-[10px] font-semibold opacity-75">
                        {isPatient ? active.patientName : m.senderKind === "STAFF" ? "Reception" : "DentaFlow AI"}
                      </p>
                      <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                      <p className="mt-1 text-right text-[9px] opacity-70">{m.timeLabel}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-slate-100 bg-white p-3"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type a reply as reception (pauses AI automatically)..."
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#146c43] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f5635] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : "Send"}
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
            Select a WhatsApp conversation
          </div>
        )}
      </div>
    </section>
  );
}
