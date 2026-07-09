// Rate-limit seam. Every abuse-sensitive route calls through this interface;
// the passthrough implementation always allows. When Upstash credentials are
// provided (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN in lib/env),
// swap `limiter` for an @upstash/ratelimit-backed implementation — call sites
// don't change.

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

export const limiter: RateLimiter = passthroughLimiter;

// Convention for keys: `${route}:${orgId}` (org-level fairness).
export function rateKey(route: string, orgId: string): string {
  return `${route}:${orgId}`;
}
