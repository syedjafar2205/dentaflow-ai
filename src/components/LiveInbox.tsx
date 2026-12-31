"use client";

import React, { useState } from "react";
import { AlertCircle, Bot, Send, UserCheck } from "lucide-react";
import type { DashboardConversation } from "@/types/dashboard";

interface LiveInboxProps {
  conversations: DashboardConversation[];
  onToggleAi: (conversationId: string, nextAiPaused: boolean) => void | Promise<void>;
  onSendReply: (conversationId: string, body: string) => void | Promise<boolean>;
}

/**
 * Two-pane WhatsApp inbox with unread counts and Take over / Resume AI toggle.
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
      aria-label="WhatsApp inbox"
      className="grid min-h-[540px] grid-cols-1 overflow-hidden rounded-card bg-surface shadow-card md:grid-cols-12"
    >
      <aside className="flex flex-col border-b border-rule md:col-span-4 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-rule px-4 py-3.5">
          <h2 className="text-base font-bold text-ink">WhatsApp inbox</h2>
          <span className="df-label-mono rounded-pill bg-accent-soft px-2.5 py-0.5 text-accent-deep">
            {conversations.filter((c) => c.unreadCount > 0).length} unread
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-rule">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted">
              No WhatsApp conversations yet.
            </div>
          ) : (
            conversations.map((c) => {
              const isSelected = active?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`cv-auto flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors duration-150 ${
                    isSelected ? "bg-paper-3" : "hover:bg-paper-2"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-ink">
                        {c.patientName}
                      </span>
                      {c.aiPaused && (
                        <span className="rounded-pill bg-caution-soft px-2 py-0.5 text-xs font-medium text-caution">
                          Human
                        </span>
                      )}
                      {c.hasSeverePain && (
                        <AlertCircle
                          className="h-4 w-4 shrink-0 text-urgent"
                          aria-label="Urgent pain reported"
                        />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {c.lastMessageText || "No messages yet"}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="df-label-mono text-muted">
                      {c.lastMessageTime}
                    </span>
                    {c.unreadCount > 0 && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-pill bg-accent px-1.5 text-xs font-medium text-accent-ink tabular-nums">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <div className="flex flex-col md:col-span-8">
        {active ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-ink">
                  {active.patientName}
                </h3>
                <p className="df-label-mono text-muted">
                  +{active.waPhone}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleAi(active.id, !active.aiPaused)}
                className={`df-btn df-btn-app ${
                  active.aiPaused ? "df-btn-primary" : ""
                }`}
              >
                {active.aiPaused ? (
                  <>
                    <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Resume AI</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Take over</span>
                  </>
                )}
              </button>
            </header>

            {active.aiPaused && (
              <div
                role="status"
                className="flex items-center gap-2 border-b border-rule bg-caution-soft px-5 py-2.5 text-xs font-medium text-caution"
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  AI is paused ({active.pausedReason ?? "manual takeover"}). Automated replies stay off until you select Resume AI.
                </span>
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto bg-paper p-5">
              {active.messages.map((m) => {
                const isPatient = m.senderKind === "PATIENT";
                return (
                  <div
                    key={m.id}
                    className={`cv-auto flex ${
                      isPatient ? "justify-start" : "justify-end"
                    }`}
                  >
                    <div
                      className={`max-w-[78%] rounded-input px-4 py-2.5 text-sm ${
                        isPatient
                          ? "bg-surface text-ink"
                          : m.senderKind === "STAFF"
                          ? "bg-ink text-paper"
                          : "bg-accent text-accent-ink"
                      }`}
                    >
                      <p className="mb-1 text-xs font-medium opacity-80">
                        {isPatient
                          ? active.patientName
                          : m.senderKind === "STAFF"
                          ? "Reception"
                          : "DentaFlow AI"}
                      </p>
                      <p className="whitespace-pre-line leading-relaxed">
                        {m.body}
                      </p>
                      <p className="df-label-mono mt-1.5 text-right opacity-75">
                        {m.timeLabel}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-3 border-t border-rule bg-surface p-3.5"
            >
              <label htmlFor="inbox-reply" className="sr-only">
                Reply as reception
              </label>
              <input
                id="inbox-reply"
                name="reply"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a reply (pauses AI automatically)"
                className="df-input df-input-app flex-1"
              />
              <button
                type="submit"
                disabled={sending}
                className="df-btn df-btn-primary df-btn-app"
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{sending ? "Sending…" : "Send"}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
            Select a conversation to read messages.
          </div>
        )}
      </div>
    </section>
  );
}
