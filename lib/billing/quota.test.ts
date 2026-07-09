import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  subFindUnique: vi.fn(),
  aggregate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    subscription: { findUnique: mocks.subFindUnique },
    usageEvent: { aggregate: mocks.aggregate },
  },
  toJson: (value: unknown) => value,
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

import { checkQuota, periodStart } from "@/lib/billing/quota";

beforeEach(() => {
  mocks.subFindUnique.mockReset();
  mocks.aggregate.mockReset();
});

describe("checkQuota", () => {
  it("allows under the free-plan limit and reports usage", async () => {
    mocks.subFindUnique.mockResolvedValue(null); // no subscription → free
    mocks.aggregate.mockResolvedValue({ _sum: { quantity: 3 } });

    const result = await checkQuota("org1", "generation");
    expect(result).toEqual({
      allowed: true,
      meter: "generation",
      used: 3,
      limit: 10,
    });
  });

  it("blocks at the limit", async () => {
    mocks.subFindUnique.mockResolvedValue({ planKey: "free" });
    mocks.aggregate.mockResolvedValue({ _sum: { quantity: 10 } });

    const result = await checkQuota("org1", "generation");
    expect(result.allowed).toBe(false);
    expect(result.used).toBe(10);
  });

  it("unlimited plans skip the usage query entirely", async () => {
    mocks.subFindUnique.mockResolvedValue({ planKey: "team" });

    const result = await checkQuota("org1", "generation");
    expect(result.allowed).toBe(true);
    expect(result.limit).toBeNull();
    expect(mocks.aggregate).not.toHaveBeenCalled();
  });

  it("unknown plan keys degrade to free limits", async () => {
    mocks.subFindUnique.mockResolvedValue({ planKey: "enterprise-legacy" });
    mocks.aggregate.mockResolvedValue({ _sum: { quantity: 0 } });

    const result = await checkQuota("org1", "generation");
    expect(result.limit).toBe(10);
  });
});

describe("periodStart", () => {
  it("month period starts on the 1st, day period at local midnight", () => {
    const now = new Date(2026, 6, 9, 15, 30); // July 9, 2026 local
    expect(periodStart("month", now).getTime()).toBe(
      new Date(2026, 6, 1).getTime()
    );
    expect(periodStart("day", now).getTime()).toBe(
      new Date(2026, 6, 9).getTime()
    );
  });
});
