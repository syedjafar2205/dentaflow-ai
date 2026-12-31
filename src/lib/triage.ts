import OpenAI from "openai";
import { z } from "zod";
import { logger } from "@/lib/logger";

export const PainTriageSchema = z.object({
  has_pain: z.boolean(),
  severity: z.enum(["none", "mild", "severe"]),
  location: z.string().nullable(),
  summary: z.string().min(1).max(240),
});

export type PainTriageResult = z.infer<typeof PainTriageSchema>;

const SEVERE_KEYWORDS = /\b(severe|unbearable|throbbing|swelling|swollen|bleeding|blood|pus|abscess|fever|can'?t sleep|cannot sleep|emergency|intense|sharp pain|extreme)\b/i;
const MILD_KEYWORDS = /\b(pain|ache|toothache|hurts|hurt|sensitive|sensitivity|sore|discomfort|mild|tingling)\b/i;
const LOCATION_PATTERN = /\b(upper|lower)\s+(left|right)?\s*(tooth|teeth|molar|gum|gums|jaw|side)?|\b(left|right)\s+(upper|lower)?\s*(tooth|teeth|molar|gum|gums|jaw|side)|\b(front|back|wisdom)\s+(tooth|teeth|molar)|\b(molar|gums?|jaw)\b/i;
const NEGATION_PATTERN = /^\s*(no|nope|none|nah|nothing|no pain|not really|all good|fine|healthy|just checkup)\b/i;

/**
 * Deterministic fallback extractor used if OpenAI is unavailable or returns invalid JSON.
 */
export function fallbackPainTriage(note: string): PainTriageResult {
  const cleaned = note.trim();
  if (!cleaned || NEGATION_PATTERN.test(cleaned)) {
    return {
      has_pain: false,
      severity: "none",
      location: null,
      summary: "No pain, swelling, or bleeding reported.",
    };
  }

  const locationMatch = cleaned.match(LOCATION_PATTERN);
  const location = locationMatch ? locationMatch[0].trim().replace(/\s+/g, " ") : null;

  if (SEVERE_KEYWORDS.test(cleaned)) {
    return {
      has_pain: true,
      severity: "severe",
      location,
      summary: location
        ? `Urgent: severe symptoms reported (${location}).`
        : "Urgent: severe pain, swelling, or bleeding reported.",
    };
  }

  if (MILD_KEYWORDS.test(cleaned)) {
    return {
      has_pain: true,
      severity: "mild",
      location,
      summary: location
        ? `Mild pain/sensitivity reported (${location}).`
        : "Mild pain or sensitivity reported.",
    };
  }

  return {
    has_pain: false,
    severity: "none",
    location: null,
    summary: cleaned.slice(0, 120),
  };
}

/**
 * Parses patient free-text pain notes into strict Zod-validated JSON using OpenAI.
 * Never handles slot calculations, booking, or pricing — strictly triage extraction.
 */
export async function extractPainTriage(
  patientText: string,
  options?: { openaiClient?: OpenAI; correlationId?: string }
): Promise<PainTriageResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!options?.openaiClient && (!apiKey || apiKey.startsWith("sk-replace"))) {
    return fallbackPainTriage(patientText);
  }

  const client = options?.openaiClient ?? new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'You are a clinical dental intake parser. Extract structured JSON ONLY with keys: "has_pain" (boolean), "severity" ("none"|"mild"|"severe"), "location" (string|null, e.g. "lower left tooth"), "summary" (short clinical summary under 120 chars). Mark "severe" if patient mentions unbearable/throbbing pain, swelling, bleeding, pus, fever, or inability to sleep. Do not give medical advice.',
        },
        {
          role: "user",
          content: patientText.slice(0, 600),
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const json = JSON.parse(raw);
    const validated = PainTriageSchema.safeParse(json);
    if (!validated.success) {
      logger.warn("LLM triage output failed Zod validation, using fallback", {
        correlationId: options?.correlationId,
        issues: validated.error.issues,
      });
      return fallbackPainTriage(patientText);
    }
    return validated.data;
  } catch (err) {
    logger.warn("LLM triage call failed, using deterministic fallback", {
      correlationId: options?.correlationId,
      error: err instanceof Error ? err.message : String(err),
    });
    return fallbackPainTriage(patientText);
  }
}

export function mapSeverityToEnum(severity: PainTriageResult["severity"]): "NONE" | "MILD" | "SEVERE" {
  if (severity === "severe") return "SEVERE";
  if (severity === "mild") return "MILD";
  return "NONE";
}
