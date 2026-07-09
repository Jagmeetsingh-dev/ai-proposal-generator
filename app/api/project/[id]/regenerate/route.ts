import { NextResponse } from "next/server";
import { z } from "zod";

import * as Sentry from "@sentry/nextjs";

import { getProject, toPipelineInput } from "@/lib/project";
import { upsertPipelineDoc } from "@/lib/documents";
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

  const generators = {
    proposal: generateProposal,
    sow: generateSOW,
    contract: generateContract,
    invoice: generateInvoice,
  } as const;

  try {
    const content = await generators[doc](plan, input);

    // Write-through to the Document table; legacy columns stay frozen. The
    // pre-regeneration content is snapshotted as a version.
    await upsertPipelineDoc({
      projectId: params.id,
      organizationId: guard.orgId,
      docType: doc,
      content,
      versioning: { cause: "generate", actorId: guard.userId },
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
