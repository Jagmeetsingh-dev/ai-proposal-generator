import { NextResponse } from "next/server";

import * as Sentry from "@sentry/nextjs";

import { requireAuth } from "@/lib/guard";
import { briefSchema } from "@/lib/validation/brief";
import { createProjectFromBrief } from "@/lib/project";

// Generation can take 30-60s; give the route room.
export const maxDuration = 120;

export async function POST(req: Request) {
  const guard = await requireAuth("project:create");
  if (!guard.ok) return guard.response;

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

  try {
    const { projectId } = await createProjectFromBrief(parsed.data, {
      orgId: guard.orgId,
      userId: guard.userId,
    });
    return NextResponse.json({ id: projectId });
  } catch (err) {
    console.error("[generate] pipeline failed:", err);
    Sentry.captureException(err);
    const message =
      err instanceof Error ? err.message : "Generation failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
