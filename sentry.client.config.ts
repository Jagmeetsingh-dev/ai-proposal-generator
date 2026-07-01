import * as Sentry from "@sentry/nextjs";

// Browser SDK init. The DSN must be public to reach the client bundle, so it is
// read from NEXT_PUBLIC_SENTRY_DSN. No-op when unset (local dev needs no setup).
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  tracesSampleRate: 0.1,
});
