import { prisma, asJson } from "@/lib/db";
import { getAuthContext } from "@/lib/auth";
import { getPipelineDocs } from "@/lib/documents";
import type { ProjectPlan } from "@/lib/validation/plan";
import type {
  ProposalDoc,
  SowDoc,
  ContractDoc,
  InvoiceDoc,
} from "@/lib/validation/documents";
import type { PipelineInput } from "@/lib/ai/types";

export interface LoadedProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  businessName: string;
  clientName: string;
  requirements: string;
  budgetAmount: number;
  budgetCurrency: string;
  budgetIsRange: boolean;
  budgetMax: number | null;
  startDate: string | null;
  durationDays: number | null;
  logo: string | null;
  status: string;
  plan: ProjectPlan | null;
  proposal: ProposalDoc | null;
  sow: SowDoc | null;
  contract: ContractDoc | null;
  invoice: InvoiceDoc | null;
}

export async function getProject(id: string): Promise<LoadedProject | null> {
  // Tenant scope: a project outside the caller's org reads as "not found".
  const { orgId } = await getAuthContext();
  const p = await prisma.project.findFirst({
    where: { id, organizationId: orgId },
  });
  if (!p) return null;

  // Dual-read: Document rows win; legacy JSON columns are the fallback for
  // projects created before the workspace migration.
  const docs = await getPipelineDocs({
    id: p.id,
    proposal: asJson<ProposalDoc>(p.proposal),
    sow: asJson<SowDoc>(p.sow),
    contract: asJson<ContractDoc>(p.contract),
    invoice: asJson<InvoiceDoc>(p.invoice),
  });

  return {
    id: p.id,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    businessName: p.businessName,
    clientName: p.clientName,
    requirements: p.requirements,
    budgetAmount: p.budgetAmount,
    budgetCurrency: p.budgetCurrency,
    budgetIsRange: p.budgetIsRange,
    budgetMax: p.budgetMax,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    durationDays: p.durationDays,
    logo: p.logo,
    status: p.status,
    plan: asJson<ProjectPlan>(p.plan),
    proposal: docs.proposal,
    sow: docs.sow,
    contract: docs.contract,
    invoice: docs.invoice,
  };
}

// Rebuild the pipeline input from a stored project (for per-document regen).
export function toPipelineInput(project: LoadedProject): PipelineInput {
  return {
    businessName: project.businessName,
    clientName: project.clientName,
    requirements: project.requirements,
    budgetCurrency: project.budgetCurrency,
    budgetIsRange: project.budgetIsRange,
    budgetAmount: project.budgetAmount,
    budgetMax: project.budgetMax ?? undefined,
    startDate: (project.startDate ?? new Date().toISOString()).slice(0, 10),
    durationDays: project.durationDays ?? 30,
  };
}
