import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock Clerk's server auth() and the Prisma client. Mocking @/lib/db also keeps
// its transitive imports (lib/env + "server-only") from running under Node.
const { authMock, findFirstMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  findFirstMock: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: authMock }));
vi.mock("@/lib/db", () => ({
  prisma: { project: { findFirst: findFirstMock } },
}));

import { requireAuth, requireProjectAccess } from "@/lib/guard";

function setAuth(a: {
  userId: string | null;
  orgId: string | null;
  orgRole?: string | null;
}) {
  authMock.mockResolvedValue(a);
}

beforeEach(() => {
  authMock.mockReset();
  findFirstMock.mockReset();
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
