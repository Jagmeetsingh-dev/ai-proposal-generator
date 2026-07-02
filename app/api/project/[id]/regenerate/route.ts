import { NextResponse } from "next/server";
import { z } from "zod";

import * as Sentry from "@sentry/nextjs";

import { prisma, toJson } from "@/lib/db";
import { getProject, toPipelineInput } from "@/lib/project";
import { requireProjectAccess } from "@/lib/guard";
import { DOC_TYPES } from "@/lib/constants";
import {
  generateProposal,
  generateSOW,
  generateContract,
  generateInvoice,
} from "@/lib/ai/generateDocuments";

export const maxDuration = 120;

const bodySchema = z.object({ doc: z.enum(DOC_TYPES) });

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireProjectAccess(params.id, "project:edit");
  if (!guard.ok) return guard.response;

  const project = await getProject(params.id);
  if (!project) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!project.plan) {
    return NextResponse.json(
      { error: "This project has no plan to regenerate from." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { doc } = parsed.data;
  const input = toPipelineInput(project);
  const plan = project.plan;

  try {
    let content: unknown;
    switch (doc) {
      case "proposal":
        content = await generateProposal(plan, input);
        break;
      case "sow":
        content = await generateSOW(plan, input);
        break;
      case "contract":
        content = await generateContract(plan, input);
        break;
      case "invoice":
        content = await generateInvoice(plan, input);
        break;
    }

    await prisma.project.update({
      where: { id: params.id },
      data: { [doc]: toJson(content) },
    });

    return NextResponse.json({ content });
  } catch (err) {
    console.error("[regenerate] failed:", err);
    Sentry.captureException(err);
    const message =
      err instanceof Error ? err.message : "Regeneration failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
