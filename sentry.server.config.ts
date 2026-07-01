import * as Sentry from "@sentry/nextjs";

// Server-runtime Sentry init. The DSN is read directly from process.env (not via
// lib/env) because this file is loaded by the SDK as bootstrap; when no DSN is
// set, Sentry initializes as a no-op so local dev needs zero Sentry setup.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  tracesSampleRate: 0.1,
});
