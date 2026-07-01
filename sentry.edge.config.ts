import * as Sentry from "@sentry/nextjs";

// Edge-runtime Sentry init (middleware / edge routes). No-op without a DSN.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  tracesSampleRate: 0.1,
});
