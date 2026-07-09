// Streaming model client for interactive chat (Vercel AI SDK).
//
// The app deliberately runs TWO AI clients:
//   - lib/ai/client.ts `completeJson` — batch JSON-mode calls with long 429
//     backoff, used by the canonical-plan pipeline. Untouched.
//   - this module — `streamText`-compatible model for conversational chat,
//     where interactivity matters more than free-tier backoff patience.
//
// Both share OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL from lib/env, so
// OpenAI-compatible endpoints (e.g. Gemini's /v1beta/openai/) keep working.
import "server-only";

import { createOpenAI } from "@ai-sdk/openai";

import { env } from "@/lib/env";

const DEFAULT_MODEL = "gpt-4o";

let cached: ReturnType<typeof createOpenAI> | null = null;

function getProvider() {
  if (!cached) {
    cached = createOpenAI({
      apiKey: env.OPENAI_API_KEY,
      baseURL: env.OPENAI_BASE_URL || undefined,
    });
  }
  return cached;
}

// `.chat()` pins the Chat Completions API — required for OpenAI-compatible
// endpoints, which don't implement the newer Responses API.
export function getStreamModel() {
  return getProvider().chat(env.OPENAI_MODEL || DEFAULT_MODEL);
}
