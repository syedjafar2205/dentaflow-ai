import OpenAI from "openai";
import { z } from "zod";
import { fallbackPainTriage } from "@/lib/triage";
import { logger } from "@/lib/logger";

export const ReceptionistIntentSchema = z.object({
  intent: z.enum([
    "book_appointment",
    "reschedule",
    "check_price",
    "clinic_info",
    "pain_emergency",
    "human_handoff",
    "general_faq",
  ]),
  reply: z.string().min(1).max(600),
  suggestedAction: z.enum(["BOOK", "PRICES", "HANDOFF", "NONE"]).default("NONE"),
});

export type ReceptionistResponse = z.infer<typeof ReceptionistIntentSchema>;

export interface ClinicKnowledgeBase {
  name: string;
  phone: string;
  address: string;
  city: string;
  timezone: string;
  googleMapsUrl?: string | null;
  workingHoursSummary: string;
  services: Array<{ name: string; durationMins: number; priceInr: number; depositAmountInr: number }>;
  doctors: Array<{ name: string; specialization: string; rating: number }>;
}

/**
 * Deterministic fallback AI Receptionist grounded strictly in the clinic's data.
 * Never invents prices, slots, or doctors. Handles English & common Hinglish keywords.
 */
export function fallbackReceptionistReply(
  userMessage: string,
  clinic: ClinicKnowledgeBase
): ReceptionistResponse {
  const text = userMessage.trim();
  const lower = text.toLowerCase();

  if (/\b(human|staff|reception|receptionist|call me|real person|agent|front desk|baat)\b/.test(lower)) {
    return {
      intent: "human_handoff",
      reply: `Connecting you to reception at ${clinic.name}. Automated replies are now paused until our staff responds.`,
      suggestedAction: "HANDOFF",
    };
  }

  if (/\b(reschedule|postpone|move|change time|change slot|cancel)\b/.test(lower)) {
    return {
      intent: "reschedule",
      reply: `I can move your booking to an open slot at ${clinic.name}. Reply 2 on your reminder message or tap Book appointment to choose a new time.`,
      suggestedAction: "BOOK",
    };
  }

  const triage = fallbackPainTriage(text);
  if (triage.has_pain && (triage.severity === "severe" || /\b(pain|dard|swelling|bleeding|toothache)\b/.test(lower))) {
    const loc = triage.location ? ` (${triage.location})` : "";
    return {
      intent: "pain_emergency",
      reply: `Sorry you're dealing with pain${loc}. ${clinic.name} flags urgent pain notes straight to the dentist before your visit. Tap Book appointment to grab the earliest open slot, or Talk to reception for immediate help.`,
      suggestedAction: "BOOK",
    };
  }

  if (/\b(price|prices|cost|fee|fees|rate|charges?|how much|kitna)\b/.test(lower)) {
    const matched = clinic.services.find((s) =>
      lower.includes(s.name.toLowerCase().split(" ")[0])
    );
    if (matched) {
      return {
        intent: "check_price",
        reply: `${matched.name} at ${clinic.name} is ${matched.durationMins} min and starts at ₹${matched.priceInr}${matched.depositAmountInr > 0 ? ` (₹${matched.depositAmountInr} optional deposit holds your slot)` : ""}. Want to book a time?`,
        suggestedAction: "BOOK",
      };
    }
    const list = clinic.services
      .slice(0, 6)
      .map((s) => `• ${s.name}: ${s.durationMins} min, from ₹${s.priceInr}`)
      .join("\n");
    return {
      intent: "check_price",
      reply: `Starting prices at ${clinic.name}:\n${list}\nFinal fees depend on clinical examination.`,
      suggestedAction: "PRICES",
    };
  }

  if (/\b(open|close|timing|timings|hours?|sunday|saturday|address|location|where|map|directions?|parking)\b/.test(lower)) {
    const mapNote = clinic.googleMapsUrl ? ` Map: ${clinic.googleMapsUrl}` : "";
    return {
      intent: "clinic_info",
      reply: `${clinic.name} is at ${clinic.address}, ${clinic.city}. Hours: ${clinic.workingHoursSummary} (${clinic.timezone}). Phone: ${clinic.phone}.${mapNote}`,
      suggestedAction: "NONE",
    };
  }

  if (/\b(doctor|dentist|specialist|ortho|root canal specialist|who)\b/.test(lower)) {
    const docs = clinic.doctors
      .map((d) => `• ${d.name} (${d.specialization}, ★ ${d.rating.toFixed(1)})`)
      .join("\n");
    return {
      intent: "clinic_info",
      reply: `Dentists at ${clinic.name}:\n${docs}\nYou can pick a preferred dentist or choose Any Available Dentist when booking.`,
      suggestedAction: "BOOK",
    };
  }

  if (/\b(book|appointment|slot|visit|checkup|cleaning|today|tomorrow)\b/.test(lower)) {
    return {
      intent: "book_appointment",
      reply: `Happy to help you book at ${clinic.name}. Choose a treatment below and I'll show only open IST slots.`,
      suggestedAction: "BOOK",
    };
  }

  return {
    intent: "general_faq",
    reply: `I'm the AI receptionist for ${clinic.name}. I can share prices, clinic hours, dentist details, or help you book an appointment. What would you like to check?`,
    suggestedAction: "BOOK",
  };
}

/**
 * Grounded AI Receptionist: answers natural-language questions strictly from
 * the clinic's live DB profile and routes intent deterministically.
 * Never invents prices, slots, or guarantees.
 */
export async function runAiReceptionist(
  userMessage: string,
  clinic: ClinicKnowledgeBase,
  options?: { openaiClient?: OpenAI; correlationId?: string }
): Promise<ReceptionistResponse> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!options?.openaiClient && (!apiKey || apiKey.startsWith("sk-replace"))) {
    return fallbackReceptionistReply(userMessage, clinic);
  }

  const client = options?.openaiClient ?? new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

  const knowledgeText = JSON.stringify({
    clinic: {
      name: clinic.name,
      address: `${clinic.address}, ${clinic.city}`,
      phone: clinic.phone,
      hours: clinic.workingHoursSummary,
      timezone: clinic.timezone,
      mapsUrl: clinic.googleMapsUrl ?? null,
    },
    services: clinic.services,
    doctors: clinic.doctors,
  });

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are the polite, concise front-desk AI receptionist for a dental clinic in India. Answer ONLY using the clinic JSON provided below. Never invent prices, doctors, discounts, or appointment slot availability. Keep replies under 3 short sentences. Return strict JSON with keys: "intent" ("book_appointment"|"reschedule"|"check_price"|"clinic_info"|"pain_emergency"|"human_handoff"|"general_faq"), "reply" (string), "suggestedAction" ("BOOK"|"PRICES"|"HANDOFF"|"NONE").\n\nClinic data:\n${knowledgeText}`,
        },
        {
          role: "user",
          content: userMessage.slice(0, 600),
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const parsed = ReceptionistIntentSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      logger.warn("AI receptionist output failed Zod validation, using fallback", {
        correlationId: options?.correlationId,
        issues: parsed.error.issues,
      });
      return fallbackReceptionistReply(userMessage, clinic);
    }
    return parsed.data;
  } catch (err) {
    logger.warn("AI receptionist LLM call failed, using deterministic fallback", {
      correlationId: options?.correlationId,
      error: err instanceof Error ? err.message : String(err),
    });
    return fallbackReceptionistReply(userMessage, clinic);
  }
}
