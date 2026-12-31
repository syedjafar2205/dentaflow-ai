import { decryptSecret, verifyHmacSha256 } from "@/lib/crypto";
import { logger } from "@/lib/logger";

export interface WaButton {
  id: string;
  title: string; // Max 20 chars per Meta spec
}

export interface WaListRow {
  id: string;
  title: string; // Max 24 chars
  description?: string; // Max 72 chars
}

export interface WaListSection {
  title: string;
  rows: WaListRow[];
}

export interface WaTemplateParameter {
  type: "text";
  text: string;
}

export interface OutboundWaMessage {
  messaging_product: "whatsapp";
  to: string;
  type: "text" | "interactive" | "template";
  text?: { body: string; preview_url?: boolean };
  interactive?: {
    type: "button" | "list";
    header?: { type: "text"; text: string };
    body: { text: string };
    footer?: { text: string };
    action:
      | { buttons: Array<{ type: "reply"; reply: { id: string; title: string } }> }
      | { button: string; sections: WaListSection[] };
  };
  template?: {
    name: string;
    language: { code: string };
    components: Array<{
      type: "body";
      parameters: WaTemplateParameter[];
    }>;
  };
}

/** Verify Meta X-Hub-Signature-256 header against raw request body */
export function verifyMetaWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  return verifyHmacSha256(rawBody, signatureHeader, appSecret, "sha256=");
}

export function buildTextPayload(to: string, body: string): OutboundWaMessage {
  return {
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body, preview_url: true },
  };
}

export function buildButtonPayload(
  to: string,
  body: string,
  buttons: WaButton[],
  headerText?: string,
  footerText?: string
): OutboundWaMessage {
  return {
    messaging_product: "whatsapp",
    to,
    type: "interactive",
    interactive: {
      type: "button",
      ...(headerText ? { header: { type: "text", text: headerText.slice(0, 60) } } : {}),
      body: { text: body },
      ...(footerText ? { footer: { text: footerText.slice(0, 60) } } : {}),
      action: {
        buttons: buttons.slice(0, 3).map((b) => ({
          type: "reply",
          reply: { id: b.id, title: b.title.slice(0, 20) },
        })),
      },
    },
  };
}

export function buildListPayload(
  to: string,
  body: string,
  buttonLabel: string,
  sections: WaListSection[],
  headerText?: string
): OutboundWaMessage {
  return {
    messaging_product: "whatsapp",
    to,
    type: "interactive",
    interactive: {
      type: "list",
      ...(headerText ? { header: { type: "text", text: headerText.slice(0, 60) } } : {}),
      body: { text: body },
      action: {
        button: buttonLabel.slice(0, 20),
        sections: sections.map((s) => ({
          title: s.title.slice(0, 24),
          rows: s.rows.slice(0, 10).map((r) => ({
            id: r.id,
            title: r.title.slice(0, 24),
            description: r.description?.slice(0, 72),
          })),
        })),
      },
    },
  };
}

/**
 * Strictly constructs a Meta WhatsApp Template payload.
 * Used for ALL out-of-session messages (24h reminders and 6-month recalls).
 */
export function buildTemplatePayload(
  to: string,
  templateName: string,
  bodyParams: string[],
  languageCode = "en_IN"
): OutboundWaMessage {
  return {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      components: [
        {
          type: "body",
          parameters: bodyParams.map((text) => ({ type: "text", text })),
        },
      ],
    },
  };
}

export interface SendWhatsAppOptions {
  phoneNumberId: string;
  encryptedAccessToken: string | null;
  payload: OutboundWaMessage;
  correlationId?: string;
}

export async function sendWhatsAppMessage(
  opts: SendWhatsAppOptions
): Promise<{ waMessageId: string; delivered: boolean }> {
  const version = process.env.META_GRAPH_API_VERSION ?? "v25.0";
  const token = opts.encryptedAccessToken
    ? decryptSecret(opts.encryptedAccessToken)
    : process.env.META_WA_ACCESS_TOKEN?.trim() || "";
  if (!token) {
    logger.warn("Skipping live Meta API call: clinic has no WhatsApp token configured", {
      correlationId: opts.correlationId,
      to: opts.payload.to,
      type: opts.payload.type,
    });
    return { waMessageId: `mock_${Date.now()}`, delivered: false };
  }

  const url = `https://graph.facebook.com/${version}/${opts.phoneNumberId}/messages`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(opts.payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    logger.error("Meta WhatsApp API send failed", {
      correlationId: opts.correlationId,
      status: res.status,
      errText,
    });
    throw new Error(`Meta WhatsApp API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { messages?: Array<{ id: string }> };
  return {
    waMessageId: data.messages?.[0]?.id ?? `wa_${Date.now()}`,
    delivered: true,
  };
}

export interface ParsedInboundMessage {
  phoneNumberId: string;
  waMessageId: string;
  from: string;
  contactName: string;
  timestamp: string;
  text: string;
  interactiveId?: string;
}

/**
 * Extracts normalized inbound messages from a Meta WhatsApp Cloud API webhook payload.
 */
export function parseMetaWebhookPayload(body: unknown): ParsedInboundMessage[] {
  const parsed: ParsedInboundMessage[] = [];
  const root = body as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          metadata?: { phone_number_id?: string };
          contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
          messages?: Array<{
            id?: string;
            from?: string;
            timestamp?: string;
            type?: string;
            text?: { body?: string };
            interactive?: {
              type?: string;
              button_reply?: { id?: string; title?: string };
              list_reply?: { id?: string; title?: string };
            };
          }>;
        };
      }>;
    }>;
  };

  for (const entry of root?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const phoneNumberId = value?.metadata?.phone_number_id ?? "";
      const contactMap = new Map<string, string>();
      for (const c of value?.contacts ?? []) {
        if (c.wa_id && c.profile?.name) {
          contactMap.set(c.wa_id, c.profile.name);
        }
      }
      for (const msg of value?.messages ?? []) {
        if (!msg.id || !msg.from) continue;
        let text = "";
        let interactiveId: string | undefined;

        if (msg.type === "text") {
          text = msg.text?.body?.trim() ?? "";
        } else if (msg.type === "interactive") {
          const btn = msg.interactive?.button_reply;
          const list = msg.interactive?.list_reply;
          if (btn) {
            interactiveId = btn.id;
            text = btn.title ?? btn.id ?? "";
          } else if (list) {
            interactiveId = list.id;
            text = list.title ?? list.id ?? "";
          }
        }

        parsed.push({
          phoneNumberId,
          waMessageId: msg.id,
          from: msg.from,
          contactName: contactMap.get(msg.from) ?? "Patient",
          timestamp: msg.timestamp ?? String(Math.floor(Date.now() / 1000)),
          text,
          interactiveId,
        });
      }
    }
  }
  return parsed;
}
