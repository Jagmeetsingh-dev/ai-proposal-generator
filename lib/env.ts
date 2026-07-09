import "server-only";
import { z } from "zod";

/**
 * Centralized, validated environment configuration.
 *
 * `process.env` is parsed once, at import time. If anything required is missing
 * or malformed, this throws a single error listing EVERY problem at once — so
 * boot fails fast with a readable message instead of a cryptic runtime throw
 * deep inside the first request.
 *
 * Server-only: this module reads server secrets and must never be imported into
 * a Client Component. Public values (NEXT_PUBLIC_*) should be read directly
 * where they are needed on the client.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // --- Required -------------------------------------------------------------
  OPENAI_API_KEY: z.string().min(1, "is required"),
  DATABASE_URL: z.string().min(1, "is required"),
  DIRECT_URL: z.string().min(1, "is required"),

  // --- Optional -------------------------------------------------------------
  OPENAI_BASE_URL: z.string().url("must be a valid URL").optional(),
  OPENAI_MODEL: z.string().min(1).optional(),
  SENTRY_DSN: z.string().url("must be a valid URL").optional(),

  // Upstash Redis (rate limiting) — when provided, lib/ratelimit.ts swaps its
  // passthrough limiter for a real one.
  UPSTASH_REDIS_REST_URL: z.string().url("must be a valid URL").optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),

  // --- Hand-rolled auth + email ----------------------------------------------
  // Every emailed link and the Google OAuth redirect URI derive from this.
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url("must be a valid URL")
    .default("http://localhost:3000"),
  // Without a key, emails print to the terminal (dev fallback).
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z
    .string()
    .min(1)
    .default("Proposal Generator <onboarding@resend.dev>"),
  // Google sign-in button appears only when both are set.
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),

  // --- Auth (Clerk): required as of Prompt 0.3 ------------------------------
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1, "is required"),
  CLERK_SECRET_KEY: z.string().min(1, "is required"),
  // Clerk route URLs (optional; Clerk provides sensible defaults).
  NEXT_PUBLIC_CLERK_SIGN_IN_URL: z.string().optional(),
  NEXT_PUBLIC_CLERK_SIGN_UP_URL: z.string().optional(),
  NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL: z.string().optional(),
  NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  • ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
  throw new Error(
    `Invalid environment configuration. Fix the following in your .env:\n${details}`
  );
}

export const env = parsed.data;
