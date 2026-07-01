import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // @react-pdf/renderer needs to stay external on the server so its
  // native-ish font/stream deps aren't bundled by webpack.
  experimental: {
    serverComponentsExternalPackages: ["@react-pdf/renderer"],
    // Enables instrumentation.ts on Next 14 (boot-time env validation + Sentry).
    instrumentationHook: true,
  },
};

// Wrap with Sentry. org/project/authToken are only used to upload source maps at
// build time; without them the build still succeeds and Sentry runs at runtime.
// These are build-time infra options, read directly from process.env.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
});
