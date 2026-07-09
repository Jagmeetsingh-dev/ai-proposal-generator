import { NextResponse } from "next/server";

import * as Sentry from "@sentry/nextjs";

import { requireAuth } from "@/lib/guard";
import { completeJson } from "@/lib/ai/client";
import { checkQuota, recordUsage } from "@/lib/billing/quota";
import { limiter, rateKey } from "@/lib/ratelimit";
import {
  buildTransformPrompt,
  transformRequestSchema,
  transformResponseSchema,
} from "@/lib/ai/transforms";

export const maxDuration = 60;

export async function POST(req: Request) {
  const guard = await requireAuth("document:edit");
  if (!guard.ok) return guard.response;

  const rate = await limiter.limit(rateKey("transform", guard.orgId));
  if (!rate.success) {
    return NextResponse.json(
      { error: "Too many requests. Try again shortly." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = transformRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const quota = await checkQuota(guard.orgId, "ai_action");
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: "Monthly AI action limit reached.",
        code: "quota_exceeded",
        meter: quota.meter,
      },
      { status: 402 }
    );
  }

  try {
    const { system, user } = buildTransformPrompt(parsed.data);
    const raw = await completeJson<unknown>({
      system,
      user,
      maxTokens: 4000,
      temperature: parsed.data.action === "grammar" ? 0.1 : 0.5,
    });
    const result = transformResponseSchema.safeParse(raw);
    if (!result.success) {
      return NextResponse.json(
        { error: "The model returned an unusable result. Try again." },
        { status: 502 }
      );
    }

    void recordUsage(guard.orgId, guard.userId, "ai_action", 1, {
      action: parsed.data.action,
    });

    return NextResponse.json({ text: result.data.text });
  } catch (err) {
    console.error("[transform] failed:", err);
    Sentry.captureException(err);
    const message =
      err instanceof Error ? err.message : "The AI action failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
