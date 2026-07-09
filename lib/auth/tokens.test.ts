import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  updateMany: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    authToken: {
      create: mocks.create,
      updateMany: mocks.updateMany,
      findUnique: mocks.findUnique,
    },
  },
}));

import { consumeAuthToken, createAuthToken } from "@/lib/auth/tokens";
import { hashToken } from "@/lib/auth/crypto";

beforeEach(() => {
  mocks.create.mockReset().mockResolvedValue({});
  mocks.updateMany.mockReset();
  mocks.findUnique.mockReset();
});

describe("createAuthToken", () => {
  it("stores only the hash, lowercased email, and a future expiry", async () => {
    const token = await createAuthToken("magic_link", "User@Example.com", "u1");

    const data = mocks.create.mock.calls[0][0].data;
    expect(data.tokenHash).toBe(hashToken(token));
    expect(data.tokenHash).not.toBe(token);
    expect(data.email).toBe("user@example.com");
    expect(data.userId).toBe("u1");
    expect(data.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});

describe("consumeAuthToken", () => {
  it("consumes atomically: the guarded updateMany must claim exactly one row", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.findUnique.mockResolvedValue({ email: "a@b.co", userId: "u1" });

    const result = await consumeAuthToken("password_reset", "tok");
    expect(result).toEqual({ email: "a@b.co", userId: "u1" });

    const where = mocks.updateMany.mock.calls[0][0].where;
    expect(where.usedAt).toBeNull();
    expect(where.expiresAt.gt).toBeInstanceOf(Date);
    expect(where.type).toBe("password_reset");
  });

  it("returns null when the token was already used or expired (count 0)", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });

    await expect(consumeAuthToken("magic_link", "tok")).resolves.toBeNull();
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });
});
