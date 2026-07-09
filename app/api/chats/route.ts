import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/guard";

// List the org's chats for the sidebar (lightweight shape, newest first,
// pinned surfaced by the client grouping).
export async function GET(req: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const url = new URL(req.url);
  const statusParam = url.searchParams.get("status");
  const status = statusParam === "archived" ? "archived" : "active";

  const items = await prisma.chat.findMany({
    where: { organizationId: guard.orgId, status },
    orderBy: [{ lastMessageAt: "desc" }],
    take: 100,
    select: {
      id: true,
      title: true,
      pinned: true,
      favorite: true,
      status: true,
      lastMessageAt: true,
      projectId: true,
    },
  });

  return NextResponse.json({ items });
}

const createSchema = z
  .object({ title: z.string().trim().min(1).max(120).optional() })
  .optional();

export async function POST(req: Request) {
  const guard = await requireAuth("chat:create");
  if (!guard.ok) return guard.response;

  let title: string | undefined;
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (parsed.success) title = parsed.data?.title;
  } catch {
    // Empty body is fine — defaults apply.
  }

  // Ensure the org mirror row exists so the Chat FK is satisfiable even if a
  // page-load sync hasn't run yet.
  await prisma.organization.upsert({
    where: { id: guard.orgId },
    create: { id: guard.orgId },
    update: {},
  });

  const chat = await prisma.chat.create({
    data: {
      organizationId: guard.orgId,
      createdById: guard.userId,
      ...(title ? { title } : {}),
    },
    select: { id: true },
  });

  return NextResponse.json({ id: chat.id }, { status: 201 });
}
