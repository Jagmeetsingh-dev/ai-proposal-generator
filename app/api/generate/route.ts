import { NextResponse } from "next/server";

import * as Sentry from "@sentry/nextjs";

import { prisma, toJson } from "@/lib/db";
import { requireAuth } from "@/lib/guard";
import { briefSchema, resolveTimeline } from "@/lib/validation/brief";
import { runPipeline } from "@/lib/ai/pipeline";
import type { PipelineInput } from "@/lib/ai/types";

// Generation can take 30-60s; give the route room.
export const maxDuration = 120;

export async function POST(req: Request) {
  const guard = await requireAuth("project:create");
  if (!guard.ok) return guard.response;
  const { orgId } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = briefSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid brief.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const brief = parsed.data;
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

  try {
    const result = await runPipeline(input);

    // Ensure the org mirror row exists so the Project FK is satisfiable even if
    // a page-load sync hasn't run yet (e.g. right after creating the org).
    await prisma.organization.upsert({
      where: { id: orgId },
      create: { id: orgId },
      update: {},
    });

    // Documents are written as Document rows (the legacy JSON columns stay
    // null for new projects); the canonical plan stays on the project.
    const project = await prisma.project.create({
      data: {
        organizationId: orgId,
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
            organizationId: orgId,
            docType,
            title: doc.title,
            content: toJson(doc),
          })),
        },
      },
      select: { id: true },
    });

    return NextResponse.json({ id: project.id });
  } catch (err) {
    console.error("[generate] pipeline failed:", err);
    Sentry.captureException(err);
    const message =
      err instanceof Error ? err.message : "Generation failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
