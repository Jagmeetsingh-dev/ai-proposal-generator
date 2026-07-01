import * as Sentry from "@sentry/nextjs";

// Runs once when the server process boots (Node and Edge runtimes).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Validate env at boot so missing/invalid config fails fast with a clear
    // message, instead of surfacing deep inside the first generation request.
    await import("./lib/env");
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

// Captures errors thrown in Server Components / route handlers / middleware.
// Invoked by Next.js 15+; harmless (never called) on Next.js 14.
export const onRequestError = Sentry.captureRequestError;
