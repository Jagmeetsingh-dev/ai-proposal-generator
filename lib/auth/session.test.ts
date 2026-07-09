import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cookieGet: vi.fn(),
  cookieSet: vi.fn(),
  sessionFindUnique: vi.fn(),
  sessionUpdate: vi.fn(),
  membershipFindUnique: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: () => ({ get: mocks.cookieGet, set: mocks.cookieSet }),
  headers: () => ({ get: () => null }),
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    session: {
      findUnique: mocks.sessionFindUnique,
      update: mocks.sessionUpdate,
    },
    membership: { findUnique: mocks.membershipFindUnique },
  },
}));

import {
  getSessionContext,
  shouldRefreshSession,
} from "@/lib/auth/session";

const HOUR = 60 * 60 * 1000;

function sessionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "s1",
    userId: "u1",
    activeOrganizationId: "orgA",
    expiresAt: new Date(Date.now() + 10 * 24 * HOUR),
    lastUsedAt: new Date(),
    user: { email: "a@b.co", name: "A" },
    ...overrides,
  };
}

beforeEach(() => {
  mocks.cookieGet.mockReset();
  mocks.cookieSet.mockReset();
  mocks.sessionFindUnique.mockReset();
  mocks.sessionUpdate.mockReset().mockResolvedValue({});
  mocks.membershipFindUnique.mockReset();
});

describe("shouldRefreshSession", () => {
  it("skips refresh under 24h, refreshes after", () => {
    const now = new Date();
    expect(shouldRefreshSession(new Date(now.getTime() - 23 * HOUR), now)).toBe(false);
    expect(shouldRefreshSession(new Date(now.getTime() - 25 * HOUR), now)).toBe(true);
  });
});

describe("getSessionContext", () => {
  it("returns null without a cookie", async () => {
    mocks.cookieGet.mockReturnValue(undefined);
    await expect(getSessionContext()).resolves.toBeNull();
  });

  it("returns null for an expired session", async () => {
    mocks.cookieGet.mockReturnValue({ value: "tok" });
    mocks.sessionFindUnique.mockResolvedValue(
      sessionRow({ expiresAt: new Date(Date.now() - 1000) })
    );
    await expect(getSessionContext()).resolves.toBeNull();
  });

  it("reads the role live from the membership of the active org", async () => {
    mocks.cookieGet.mockReturnValue({ value: "tok" });
    mocks.sessionFindUnique.mockResolvedValue(sessionRow());
    mocks.membershipFindUnique.mockResolvedValue({ role: "org:manager" });

    const ctx = await getSessionContext();
    expect(ctx).toMatchObject({
      userId: "u1",
      orgId: "orgA",
      orgRole: "org:manager",
      email: "a@b.co",
    });
  });

  it("drops the active org when the membership no longer exists", async () => {
    mocks.cookieGet.mockReturnValue({ value: "tok" });
    mocks.sessionFindUnique.mockResolvedValue(sessionRow());
    mocks.membershipFindUnique.mockResolvedValue(null);

    const ctx = await getSessionContext();
    expect(ctx?.orgId).toBeNull();
    expect(ctx?.orgRole).toBeNull();
  });

  it("slides expiry (one write) only when the session is stale", async () => {
    mocks.cookieGet.mockReturnValue({ value: "tok" });
    mocks.sessionFindUnique.mockResolvedValue(
      sessionRow({ lastUsedAt: new Date(Date.now() - 25 * HOUR) })
    );
    mocks.membershipFindUnique.mockResolvedValue({ role: "org:admin" });

    await getSessionContext();
    expect(mocks.sessionUpdate).toHaveBeenCalledTimes(1);

    mocks.sessionUpdate.mockClear();
    mocks.sessionFindUnique.mockResolvedValue(
      sessionRow({ lastUsedAt: new Date() })
    );
    await getSessionContext();
    expect(mocks.sessionUpdate).not.toHaveBeenCalled();
  });
});
