import { generatePlan } from "./generatePlan";
import {
  generateProposal,
  generateSOW,
  generateContract,
  generateInvoice,
} from "./generateDocuments";
import type { PipelineInput } from "./types";
import type { ProjectPlan } from "@/lib/validation/plan";
import type {
  ProposalDoc,
  SowDoc,
  ContractDoc,
  InvoiceDoc,
} from "@/lib/validation/documents";

export interface PipelineResult {
  plan: ProjectPlan;
  proposal: ProposalDoc;
  sow: SowDoc;
  contract: ContractDoc;
  invoice: InvoiceDoc;
}

// Step 1 produces the canonical plan. Steps 2-5 derive the four documents from
// it. We run them SEQUENTIALLY rather than in parallel: free LLM tiers have low
// per-minute request limits, and a 4-way burst trips them. Sequentially the
// documents are independent of each other (all derive only from the plan), so
// ordering doesn't matter — it just spreads the calls out.
export async function runPipeline(
  input: PipelineInput
): Promise<PipelineResult> {
  const plan = await generatePlan(input);

  const proposal = await generateProposal(plan, input);
  const sow = await generateSOW(plan, input);
  const contract = await generateContract(plan, input);
  const invoice = await generateInvoice(plan, input);

  return { plan, proposal, sow, contract, invoice };
}

export type { PipelineInput };
