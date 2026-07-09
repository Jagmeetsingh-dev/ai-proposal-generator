import { prisma, asJson, toJson } from "@/lib/db";
import { getAuthContext } from "@/lib/auth";
import { getPipelineDocs } from "@/lib/documents";
import { recordUsage } from "@/lib/billing/quota";
import { recordAudit } from "@/lib/audit";
import { runPipeline, type PipelineProgress } from "@/lib/ai/pipeline";
import { resolveTimeline, type BriefInput } from "@/lib/validation/brief";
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

export interface CreatedProjectDoc {
  id: string;
  docType: string;
  title: string;
}

// Shared generation entry point: the /new form (via POST /api/generate) and
// the chat submit_brief tool both come through here, so a brief always takes
// the same path — canonical plan pipeline, Document rows, usage metering.
export async function createProjectFromBrief(
  brief: BriefInput,
  ctx: { orgId: string; userId: string },
  onProgress?: PipelineProgress
): Promise<{ projectId: string; documents: CreatedProjectDoc[] }> {
  const { startDate, durationDays } = resolveTimeline(brief);

  const input: PipelineInput = {
    businessName: brief.businessName,
    clientName: brief.clientName,
    requirements: brief.requirements,
    budgetCurrency: brief.budgetCurrency,
    budgetIsRange: brief.budgetIsRange,
    budgetAmount: brief.budgetAmount,
    budgetMax: brief.budgetMax,
    startDate: startDate.toISOString().slice(0, 10),
    durationDays,
  };

  const result = await runPipeline(input, onProgress);

  // Ensure the org mirror row exists so the Project FK is satisfiable even if
  // a page-load sync hasn't run yet (e.g. right after creating the org).
  await prisma.organization.upsert({
    where: { id: ctx.orgId },
    create: { id: ctx.orgId },
    update: {},
  });

  const project = await prisma.project.create({
    data: {
      organizationId: ctx.orgId,
      businessName: brief.businessName,
      clientName: brief.clientName,
      requirements: brief.requirements,
      budgetAmount: brief.budgetAmount,
      budgetCurrency: brief.budgetCurrency,
      budgetIsRange: brief.budgetIsRange,
      budgetMax: brief.budgetMax ?? null,
      startDate,
      durationDays,
      logo: brief.logo ?? null,
      plan: toJson(result.plan),
      status: "generated",
      documents: {
        create: (
          [
            ["proposal", result.proposal],
            ["sow", result.sow],
            ["contract", result.contract],
            ["invoice", result.invoice],
          ] as const
        ).map(([docType, doc]) => ({
          organizationId: ctx.orgId,
          docType,
          title: doc.title,
          content: toJson(doc),
          versions: {
            create: {
              content: toJson(doc),
              cause: "generate",
              createdById: ctx.userId,
            },
          },
        })),
      },
    },
    select: {
      id: true,
      documents: { select: { id: true, docType: true, title: true } },
    },
  });

  await recordUsage(ctx.orgId, ctx.userId, "generation", 1, {
    projectId: project.id,
  });
  void recordAudit({
    orgId: ctx.orgId,
    actorId: ctx.userId,
    action: "project.create",
    entityType: "project",
    entityId: project.id,
  });

  return { projectId: project.id, documents: project.documents };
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
