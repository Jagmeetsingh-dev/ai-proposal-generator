import { NextResponse } from "next/server";
import { z } from "zod";

import { getSessionContext, setActiveOrganization } from "@/lib/auth/session";
import { createOrganizationForUser, listUserOrganizations } from "@/lib/orgs";
import { recordAudit } from "@/lib/audit";

// These two endpoints require a session but deliberately NOT an active org —
// they're how a user without one gets their first org.

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const items = await listUserOrganizations(ctx.userId);
  return NextResponse.json({ items, activeOrganizationId: ctx.orgId });
}

const createSchema = z.object({
  name: z.string().trim().min(1, "Organization name is required").max(80),
});

export async function POST(req: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const org = await createOrganizationForUser(ctx.userId, parsed.data.name);
  await setActiveOrganization(ctx.sessionId, org.id);
  void recordAudit({
    orgId: org.id,
    actorId: ctx.userId,
    action: "org.create",
    entityType: "organization",
    entityId: org.id,
  });

  return NextResponse.json(org, { status: 201 });
}
