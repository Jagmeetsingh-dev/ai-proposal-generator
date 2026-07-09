import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock the Prisma client (also keeps transitive lib/env + "server-only" from
// running under Node) — same approach as lib/guard.test.ts.
const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  versionFindFirst: vi.fn(),
  versionCreate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    document: {
      findMany: mocks.findMany,
      findFirst: mocks.findFirst,
      create: mocks.create,
      update: mocks.update,
    },
    version: {
      findFirst: mocks.versionFindFirst,
      create: mocks.versionCreate,
    },
  },
  asJson: <T>(value: unknown): T | null => (value as T) ?? null,
  toJson: (value: unknown) => value,
}));

import { getPipelineDocs, upsertPipelineDoc } from "@/lib/documents";

const legacyProject = {
  id: "p1",
  proposal: { title: "Legacy proposal", sections: [] },
  sow: null,
  contract: null,
  invoice: null,
};

beforeEach(() => {
  mocks.findMany.mockReset();
  mocks.findFirst.mockReset();
  mocks.create.mockReset();
  mocks.update.mockReset();
  mocks.versionFindFirst.mockReset();
  mocks.versionCreate.mockReset();
});

describe("getPipelineDocs (dual-read)", () => {
  it("prefers a Document row over the legacy column", async () => {
    mocks.findMany.mockResolvedValue([
      { docType: "proposal", content: { title: "Row proposal", sections: [] } },
    ]);

    const docs = await getPipelineDocs(legacyProject);
    expect(docs.proposal?.title).toBe("Row proposal");
  });

  it("falls back to the legacy column when no row exists", async () => {
    mocks.findMany.mockResolvedValue([]);

    const docs = await getPipelineDocs(legacyProject);
    expect(docs.proposal?.title).toBe("Legacy proposal");
  });

  it("returns null when neither a row nor a legacy column exists", async () => {
    mocks.findMany.mockResolvedValue([]);

    const docs = await getPipelineDocs(legacyProject);
    expect(docs.sow).toBeNull();
    expect(docs.contract).toBeNull();
    expect(docs.invoice).toBeNull();
  });

  it("uses the newest row when a docType has duplicates", async () => {
    // Rows arrive ordered by updatedAt ascending; the last one must win.
    mocks.findMany.mockResolvedValue([
      { docType: "sow", content: { title: "Old sow" } },
      { docType: "sow", content: { title: "New sow" } },
    ]);

    const docs = await getPipelineDocs(legacyProject);
    expect(docs.sow?.title).toBe("New sow");
  });
});

describe("upsertPipelineDoc (write-through)", () => {
  const content = { title: "Edited proposal" };

  it("updates the existing row for the docType", async () => {
    mocks.findFirst.mockResolvedValue({ id: "doc1" });

    await upsertPipelineDoc({
      projectId: "p1",
      organizationId: "org1",
      docType: "proposal",
      content,
    });

    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "doc1" },
      data: { title: "Edited proposal", content },
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("creates a row when none exists (lazy migration on first edit)", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await upsertPipelineDoc({
      projectId: "p1",
      organizationId: "org1",
      docType: "proposal",
      content,
    });

    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        projectId: "p1",
        organizationId: "org1",
        docType: "proposal",
        title: "Edited proposal",
        content,
      },
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("snapshots the previous content as a version before a non-autosave write", async () => {
    const previous = { title: "Old proposal" };
    mocks.findFirst.mockResolvedValue({ id: "doc1", content: previous });

    await upsertPipelineDoc({
      projectId: "p1",
      organizationId: "org1",
      docType: "proposal",
      content,
      versioning: { cause: "generate", actorId: "u1" },
    });

    expect(mocks.versionCreate).toHaveBeenCalledWith({
      data: {
        documentId: "doc1",
        content: previous,
        cause: "generate",
        createdById: "u1",
      },
    });
  });

  it("throttles autosave versions: skips when a recent version exists", async () => {
    mocks.findFirst.mockResolvedValue({ id: "doc1", content: {} });
    mocks.versionFindFirst.mockResolvedValue({ createdAt: new Date() });

    await upsertPipelineDoc({
      projectId: "p1",
      organizationId: "org1",
      docType: "proposal",
      content,
      versioning: { cause: "autosave", actorId: "u1" },
    });

    expect(mocks.versionCreate).not.toHaveBeenCalled();
  });

  it("cuts an autosave version when the last one is old enough", async () => {
    mocks.findFirst.mockResolvedValue({ id: "doc1", content: {} });
    mocks.versionFindFirst.mockResolvedValue({
      createdAt: new Date(Date.now() - 11 * 60 * 1000),
    });

    await upsertPipelineDoc({
      projectId: "p1",
      organizationId: "org1",
      docType: "proposal",
      content,
      versioning: { cause: "autosave", actorId: "u1" },
    });

    expect(mocks.versionCreate).toHaveBeenCalled();
  });
});
