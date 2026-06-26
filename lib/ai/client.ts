import OpenAI from "openai";

let cached: OpenAI | null = null;

function usingCompatEndpoint(): boolean {
  return Boolean(process.env.OPENAI_BASE_URL);
}

export function getOpenAI(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to your .env file to generate documents."
    );
  }
  if (!cached) {
    cached = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      // Optional: point at an OpenAI-compatible endpoint (e.g. Google Gemini's
      // https://generativelanguage.googleapis.com/v1beta/openai/). Unset = OpenAI.
      baseURL: process.env.OPENAI_BASE_URL || undefined,
      // We do our own 429-aware backoff below.
      maxRetries: 0,
    });
  }
  return cached;
}

export function getModel(): string {
  return process.env.OPENAI_MODEL || "gpt-4o";
}

// Remove any stray markdown code fences a model may wrap JSON in.
function stripFences(text: string): string {
  let t = text.trim();
  if (t.startsWith("```")) {
    t = t.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "");
  }
  return t.trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// Retry transient failures (429 rate limits, 5xx) with escalating backoff.
// Free Gemini tiers have low per-minute limits, so we wait long enough for the
// window to reset rather than failing fast.
const BACKOFF_MS = [4000, 12000, 28000];

async function createWithRetry(
  params: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming
): Promise<OpenAI.Chat.ChatCompletion> {
  const openai = getOpenAI();
  let lastErr: unknown;
  for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
    try {
      return await openai.chat.completions.create(params);
    } catch (err) {
      lastErr = err;
      const status =
        err instanceof OpenAI.APIError ? err.status : undefined;
      const retryable = status === 429 || (status != null && status >= 500);
      if (!retryable || attempt === BACKOFF_MS.length) throw err;
      await sleep(BACKOFF_MS[attempt]);
    }
  }
  throw lastErr;
}

export interface CompleteJsonOptions {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
}

/**
 * Calls the model in JSON mode and returns parsed JSON. Retries once on a parse
 * failure (appending a corrective instruction). Higher-level callers handle
 * schema/constraint retries.
 */
export async function completeJson<T = unknown>(
  opts: CompleteJsonOptions
): Promise<T> {
  const model = getModel();

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: opts.system },
    { role: "user", content: opts.user },
  ];

  for (let attempt = 0; attempt < 2; attempt++) {
    const params: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming = {
      model,
      messages,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens ?? 4000,
      response_format: { type: "json_object" },
    };
    // Gemini 2.5 models "think" by default, which eats the token budget and can
    // truncate output. Dampen it on the compat endpoint to leave room for JSON.
    if (usingCompatEndpoint()) {
      (params as unknown as Record<string, unknown>).reasoning_effort = "low";
    }

    const res = await createWithRetry(params);
    const choice = res.choices[0];
    const content = choice?.message?.content ?? "";

    // Truncated output (hit the token cap) can't be valid JSON — say so clearly.
    if (choice?.finish_reason === "length") {
      if (attempt === 0) {
        messages.push({ role: "assistant", content });
        messages.push({
          role: "user",
          content:
            "Your response was cut off. Respond again with the COMPLETE JSON object only, and be more concise so it fits.",
        });
        continue;
      }
      throw new Error(
        "The model's response was truncated before it could return complete JSON. Try a shorter brief or a larger token budget."
      );
    }

    try {
      return JSON.parse(stripFences(content)) as T;
    } catch {
      if (attempt === 0) {
        messages.push({ role: "assistant", content });
        messages.push({
          role: "user",
          content:
            "That was not valid JSON. Respond again with ONLY a single valid JSON object. No prose, no markdown, no backticks.",
        });
        continue;
      }
      throw new Error("The model did not return valid JSON.");
    }
  }
  // Unreachable, but satisfies the type checker.
  throw new Error("The model did not return valid JSON.");
}
