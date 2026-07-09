// Prompt registry for per-section AI actions. Client-safe (pure data);
// the /api/ai/transform route feeds these to completeJson.
import { z } from "zod";

export const TRANSFORM_ACTIONS = [
  "rewrite",
  "shorten",
  "expand",
  "tone",
  "grammar",
  "summarize",
  "translate",
  "regenerate",
] as const;
export type TransformAction = (typeof TRANSFORM_ACTIONS)[number];

export const TONES = ["professional", "friendly", "legal", "executive"] as const;
export type Tone = (typeof TONES)[number];

export const transformRequestSchema = z.object({
  action: z.enum(TRANSFORM_ACTIONS),
  text: z.string().min(1).max(20000),
  tone: z.enum(TONES).optional(),
  language: z.string().min(2).max(40).optional(),
  /* Context for grounded rewrites: what document/section this text lives in */
  docType: z.string().optional(),
  heading: z.string().optional(),
});
export type TransformRequest = z.infer<typeof transformRequestSchema>;

const INSTRUCTIONS: Record<TransformAction, (req: TransformRequest) => string> = {
  rewrite: () =>
    "Rewrite the text to be clearer and more compelling. Keep the same meaning, facts, numbers, and approximate length.",
  shorten: () =>
    "Rewrite the text to roughly half its length. Keep every fact, number, and commitment; cut filler and redundancy.",
  expand: () =>
    "Expand the text with more depth and specificity — roughly 1.5–2× the length. Never invent facts, numbers, or commitments that are not implied by the original.",
  tone: (req) => {
    const tone = req.tone ?? "professional";
    const guides: Record<Tone, string> = {
      professional:
        "polished business prose — confident, precise, courteous",
      friendly:
        "warm and approachable — plain words, contractions welcome, still credible",
      legal:
        "formal contractual register — precise, unambiguous, defined-term discipline",
      executive:
        "boardroom brevity — outcome-first, no hedging, no filler",
    };
    return `Rewrite the text in a ${tone} tone (${guides[tone]}). Keep all facts, numbers, and commitments unchanged.`;
  },
  grammar: () =>
    "Correct grammar, spelling, and punctuation only. Do not rephrase beyond what corrections require.",
  summarize: () =>
    "Summarize the text in 2–3 sentences, keeping the most decision-relevant facts and numbers.",
  translate: (req) =>
    `Translate the text into ${req.language ?? "Spanish"}. Preserve formatting, names, and numbers exactly.`,
  regenerate: (req) =>
    `Write a fresh version of this ${req.docType ?? "document"} section${
      req.heading ? ` titled "${req.heading}"` : ""
    } from scratch. Same purpose and facts, new wording and structure.`,
};

export function buildTransformPrompt(req: TransformRequest): {
  system: string;
  user: string;
} {
  const context =
    req.docType || req.heading
      ? `The text is a section${req.heading ? ` ("${req.heading}")` : ""} of a business ${req.docType ?? "document"}. `
      : "";

  return {
    system: `You edit business-document prose. ${context}${INSTRUCTIONS[req.action](req)}

The text may contain simple markdown (bold, italic, lists, links) — preserve or improve it, but add no headings.
Respond with ONLY a JSON object: {"text": "the transformed text"}`,
    user: req.text,
  };
}

export const transformResponseSchema = z.object({ text: z.string().min(1) });
