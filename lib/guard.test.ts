import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the session context and the Prisma client. Mocking @/lib/db also keeps
// its transitive imports (lib/env + "server-only") from running under Node.
const { sessionMock, findFirstMock, chatFindFirstMock } = vi.hoisted(() => ({
  sessionMock: vi.fn(),
  findFirstMock: vi.fn(),
  chatFindFirstMock: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ getSessionContext: sessionMock }));
vi.mock("@/lib/db", () => ({
  prisma: {
    project: { findFirst: findFirstMock },
    chat: { findFirst: chatFindFirstMock },
  },
}));

import {
  requireAuth,
  requireChatAccess,
  requireProjectAccess,
} from "@/lib/guard";

function setAuth(a: {
  userId: string | null;
  orgId: string | null;
  orgRole?: string | null;
}) {
  sessionMock.mockResolvedValue(
    a.userId
      ? {
          sessionId: "s1",
          userId: a.userId,
          orgId: a.orgId,
          orgRole: a.orgRole ?? null,
          email: null,
          name: null,
        }
      : null
  );
}

beforeEach(() => {
  sessionMock.mockReset();
  findFirstMock.mockReset();
  chatFindFirstMock.mockReset();
});

describe("requireAuth", () => {
  it("401 when unauthenticated", async () => {
    setAuth({ userId: null, orgId: null });
    const r = await requireAuth("project:create");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(401);
  });

  it("403 when in the org but the role lacks the permission", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:viewer" });
    const r = await requireAuth("project:create");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(403);
  });

  it("allows when the role has the permission", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:member" });
    const r = await requireAuth("project:create");
    expect(r.ok).toBe(true);
  });
});

describe("requireProjectAccess", () => {
  it("401 when unauthenticated", async () => {
    setAuth({ userId: null, orgId: null });
    const r = await requireProjectAccess("p1", "project:read");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(401);
  });

  it("404 when the project is outside the caller's org", async () => {
    setAuth({ userId: "u1", orgId: "orgB", orgRole: "org:member" });
    findFirstMock.mockResolvedValue(null);
    const r = await requireProjectAccess("p1", "project:read");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(404);
  });

  it("403 when owned but the role lacks the permission", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:viewer" });
    findFirstMock.mockResolvedValue({ id: "p1" });
    const r = await requireProjectAccess("p1", "project:edit");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(403);
  });

  it("404 (not 403) for a cross-org id even when the role lacks permission", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:viewer" });
    findFirstMock.mockResolvedValue(null);
    const r = await requireProjectAccess("p1", "project:edit");
    expect(r.ok).toBe(false);
    // Ownership (404) is checked before the permission (403) — no enumeration.
    if (!r.ok) expect(r.response.status).toBe(404);
  });

  it("allows when owned and the role has the permission", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:member" });
    findFirstMock.mockResolvedValue({ id: "p1" });
    const r = await requireProjectAccess("p1", "project:edit");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.userId).toBe("u1");
      expect(r.orgId).toBe("orgA");
    }
  });
});

describe("requireChatAccess", () => {
  it("401 when unauthenticated", async () => {
    setAuth({ userId: null, orgId: null });
    const r = await requireChatAccess("c1", "chat:create");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(401);
  });

  it("404 (not 403) for a cross-org chat even when the role lacks permission", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:viewer" });
    chatFindFirstMock.mockResolvedValue(null);
    const r = await requireChatAccess("c1", "chat:manage");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(404);
  });

  it("403 when the chat is owned but the role lacks the permission", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:viewer" });
    chatFindFirstMock.mockResolvedValue({ id: "c1" });
    const r = await requireChatAccess("c1", "chat:create");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.response.status).toBe(403);
  });

  it("allows an org member to use their org's chat", async () => {
    setAuth({ userId: "u1", orgId: "orgA", orgRole: "org:member" });
    chatFindFirstMock.mockResolvedValue({ id: "c1" });
    const r = await requireChatAccess("c1", "chat:manage");
    expect(r.ok).toBe(true);
  });
});
