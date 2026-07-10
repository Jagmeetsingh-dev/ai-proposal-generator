// Rate-limit seam. Every abuse-sensitive route calls through this interface.
// With Upstash credentials (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
// in lib/env), keys get a real per-route sliding window; without them, the
// passthrough implementation always allows — call sites never change.
import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { env } from "@/lib/env";

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  reset: number; // epoch ms when the window resets
}

export interface RateLimiter {
  limit(key: string): Promise<RateLimitResult>;
}

const passthroughLimiter: RateLimiter = {
  async limit() {
    return { success: true, remaining: Number.MAX_SAFE_INTEGER, reset: 0 };
  },
};

// Sliding windows per route prefix (see rateKey). Auth routes are keyed by
// client IP, everything else by org — so these are per-IP / per-org budgets.
const ROUTE_LIMITS: Record<string, [requests: number, window: Duration]> = {
  generate: [10, "10 m"],
  chat: [30, "1 m"],
  transform: [20, "1 m"],
  "auth:sign-in": [10, "1 m"],
  "auth:sign-up": [10, "10 m"],
  "auth:forgot-password": [5, "10 m"],
  "auth:magic-link": [5, "10 m"],
};
const DEFAULT_LIMIT: [requests: number, window: Duration] = [60, "1 m"];

// Longest configured prefix of the key; falls back to the first segment
// (ids may themselves contain ":", e.g. IPv6 addresses).
function routeOf(key: string): string {
  let match = "";
  for (const route of Object.keys(ROUTE_LIMITS)) {
    if (key.startsWith(`${route}:`) && route.length > match.length) match = route;
  }
  return match || key.split(":")[0];
}

function upstashLimiter(url: string, token: string): RateLimiter {
  const redis = new Redis({ url, token });
  const perRoute = new Map<string, Ratelimit>();

  return {
    async limit(key) {
      const route = routeOf(key);
      let rl = perRoute.get(route);
      if (!rl) {
        const [requests, window] = ROUTE_LIMITS[route] ?? DEFAULT_LIMIT;
        rl = new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(requests, window),
          prefix: "rl",
        });
        perRoute.set(route, rl);
      }
      try {
        const { success, remaining, reset } = await rl.limit(key);
        return { success, remaining, reset };
      } catch (err) {
        // Fail open: a Redis outage must not take generation/auth down with it.
        console.error("ratelimit: Upstash unavailable, allowing request", err);
        return { success: true, remaining: 0, reset: 0 };
      }
    },
  };
}

export const limiter: RateLimiter =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? upstashLimiter(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
    : passthroughLimiter;

// Convention for keys: `${route}:${orgId}` (org-level fairness).
export function rateKey(route: string, orgId: string): string {
  return `${route}:${orgId}`;
}
