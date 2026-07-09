import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock the generators so no model calls (or env validation) happen.
const gens = vi.hoisted(() => ({
  plan: vi.fn(),
  proposal: vi.fn(),
  sow: vi.fn(),
  contract: vi.fn(),
  invoice: vi.fn(),
}));

vi.mock("@/lib/ai/generatePlan", () => ({ generatePlan: gens.plan }));
vi.mock("@/lib/ai/generateDocuments", () => ({
  generateProposal: gens.proposal,
  generateSOW: gens.sow,
  generateContract: gens.contract,
  generateInvoice: gens.invoice,
}));

import { runPipeline } from "@/lib/ai/pipeline";
import type { PipelineInput } from "@/lib/ai/types";

const INPUT: PipelineInput = {
  businessName: "Acme",
  clientName: "Globex",
  requirements: "Build an ecommerce storefront with checkout.",
  budgetCurrency: "USD",
  budgetIsRange: false,
  budgetAmount: 10000,
  startDate: "2026-08-01",
  durationDays: 30,
};

beforeEach(() => {
  gens.plan.mockReset().mockResolvedValue({ projectTitle: "Store" });
  gens.proposal.mockReset().mockResolvedValue({ title: "Proposal" });
  gens.sow.mockReset().mockResolvedValue({ title: "SOW" });
  gens.contract.mockReset().mockResolvedValue({ title: "Contract" });
  gens.invoice.mockReset().mockResolvedValue({ title: "Invoice" });
});

describe("runPipeline", () => {
  it("reports progress in pipeline order as each step completes", async () => {
    const seen: string[] = [];
    await runPipeline(INPUT, (step) => seen.push(step));
    expect(seen).toEqual(["plan", "proposal", "sow", "contract", "invoice"]);
  });

  it("derives every document from the one canonical plan", async () => {
    const result = await runPipeline(INPUT);

    const plan = gens.plan.mock.results[0].value;
    for (const gen of [gens.proposal, gens.sow, gens.contract, gens.invoice]) {
      expect(gen).toHaveBeenCalledWith(await plan, INPUT);
    }
    expect(result.plan.projectTitle).toBe("Store");
  });

  it("works without a progress callback (the /api/generate path)", async () => {
    await expect(runPipeline(INPUT)).resolves.toBeTruthy();
  });
});
