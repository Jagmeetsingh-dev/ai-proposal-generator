import { NextResponse } from "next/server";
import { z } from "zod";

import { getSessionContext, setActiveOrganization } from "@/lib/auth/session";
import { acceptInvitation, acceptInvitationById } from "@/lib/orgs";

const schema = z
  .object({
    token: z.string().min(1).optional(),
    invitationId: z.string().min(1).optional(),
  })
  .refine((d) => Boolean(d.token) !== Boolean(d.invitationId), {
    message: "Provide either token or invitationId.",
  });

// Session required; an active org is NOT (accepting may grant the first one).
export async function POST(req: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const result = parsed.data.token
    ? await acceptInvitation(ctx.userId, ctx.email, parsed.data.token)
    : await acceptInvitationById(
        ctx.userId,
        ctx.email,
        parsed.data.invitationId!
      );
  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          result.reason === "email_mismatch"
            ? "This invitation was sent to a different email address."
            : "This invitation is invalid or has expired.",
      },
      { status: result.reason === "email_mismatch" ? 403 : 400 }
    );
  }

  await setActiveOrganization(ctx.sessionId, result.organizationId);
  return NextResponse.json({ organizationId: result.organizationId });
}
