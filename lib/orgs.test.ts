import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invitationFindUnique: vi.fn(),
  invitationUpdateMany: vi.fn(),
  membershipUpsert: vi.fn(),
  membershipFindUnique: vi.fn(),
  membershipCount: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    invitation: {
      findUnique: mocks.invitationFindUnique,
      updateMany: mocks.invitationUpdateMany,
    },
    membership: {
      upsert: mocks.membershipUpsert,
      findUnique: mocks.membershipFindUnique,
      count: mocks.membershipCount,
    },
    $transaction: mocks.transaction,
  },
}));

import { acceptInvitation, isLastAdmin } from "@/lib/orgs";

function invitation(overrides: Record<string, unknown> = {}) {
  return {
    email: "invitee@x.co",
    role: "org:member",
    organizationId: "orgA",
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    acceptedAt: null,
    ...overrides,
  };
}

beforeEach(() => {
  mocks.invitationFindUnique.mockReset();
  mocks.invitationUpdateMany.mockReset();
  mocks.membershipUpsert.mockReset().mockResolvedValue({});
  mocks.membershipFindUnique.mockReset();
  mocks.membershipCount.mockReset();
});

describe("acceptInvitation", () => {
  it("joins the org when the email matches (case-insensitive)", async () => {
    mocks.invitationFindUnique.mockResolvedValue(invitation());
    mocks.invitationUpdateMany.mockResolvedValue({ count: 1 });

    const result = await acceptInvitation("u1", "INVITEE@x.co", "tok");
    expect(result).toEqual({
      ok: true,
      organizationId: "orgA",
      role: "org:member",
    });
    expect(mocks.membershipUpsert).toHaveBeenCalled();
  });

  it("rejects a mismatched email without consuming the token", async () => {
    mocks.invitationFindUnique.mockResolvedValue(invitation());

    const result = await acceptInvitation("u1", "someone-else@x.co", "tok");
    expect(result).toEqual({ ok: false, reason: "email_mismatch" });
    expect(mocks.invitationUpdateMany).not.toHaveBeenCalled();
  });

  it("rejects expired or already-accepted invitations", async () => {
    mocks.invitationFindUnique.mockResolvedValue(
      invitation({ expiresAt: new Date(Date.now() - 1000) })
    );
    await expect(acceptInvitation("u1", "invitee@x.co", "tok")).resolves.toEqual(
      { ok: false, reason: "invalid" }
    );

    mocks.invitationFindUnique.mockResolvedValue(
      invitation({ acceptedAt: new Date() })
    );
    await expect(acceptInvitation("u1", "invitee@x.co", "tok")).resolves.toEqual(
      { ok: false, reason: "invalid" }
    );
  });

  it("loses the race gracefully when another request claimed the token", async () => {
    mocks.invitationFindUnique.mockResolvedValue(invitation());
    mocks.invitationUpdateMany.mockResolvedValue({ count: 0 });

    const result = await acceptInvitation("u1", "invitee@x.co", "tok");
    expect(result).toEqual({ ok: false, reason: "invalid" });
    expect(mocks.membershipUpsert).not.toHaveBeenCalled();
  });
});

describe("isLastAdmin", () => {
  it("true when the user is the only admin", async () => {
    mocks.membershipFindUnique.mockResolvedValue({ role: "org:admin" });
    mocks.membershipCount.mockResolvedValue(1);
    await expect(isLastAdmin("orgA", "u1")).resolves.toBe(true);
  });

  it("false when there are other admins", async () => {
    mocks.membershipFindUnique.mockResolvedValue({ role: "org:admin" });
    mocks.membershipCount.mockResolvedValue(2);
    await expect(isLastAdmin("orgA", "u1")).resolves.toBe(false);
  });

  it("false when the user isn't an admin at all", async () => {
    mocks.membershipFindUnique.mockResolvedValue({ role: "org:member" });
    await expect(isLastAdmin("orgA", "u1")).resolves.toBe(false);
    expect(mocks.membershipCount).not.toHaveBeenCalled();
  });
});
