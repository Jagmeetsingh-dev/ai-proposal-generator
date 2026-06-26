import { NextResponse } from "next/server";

import { prisma, stringifyJson } from "@/lib/db";
import { briefSchema, resolveTimeline } from "@/lib/validation/brief";
import { runPipeline } from "@/lib/ai/pipeline";
import type { PipelineInput } from "@/lib/ai/types";

// Generation can take 30-60s; give the route room.
export const maxDuration = 120;

export async function POST(req: Request) {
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

    const project = await prisma.project.create({
      data: {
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
        plan: stringifyJson(result.plan),
        proposal: stringifyJson(result.proposal),
        sow: stringifyJson(result.sow),
        contract: stringifyJson(result.contract),
        invoice: stringifyJson(result.invoice),
        status: "generated",
      },
      select: { id: true },
    });

    return NextResponse.json({ id: project.id });
  } catch (err) {
    console.error("[generate] pipeline failed:", err);
    const message =
      err instanceof Error ? err.message : "Generation failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
