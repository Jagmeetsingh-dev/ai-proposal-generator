import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireChatAccess } from "@/lib/guard";
import { recordAudit } from "@/lib/audit";
import { toUIMessage } from "@/lib/chat/messages";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireChatAccess(params.id);
  if (!guard.ok) return guard.response;

  const chat = await prisma.chat.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      title: true,
      status: true,
      pinned: true,
      favorite: true,
      projectId: true,
      lastMessageAt: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, role: true, content: true, parts: true },
      },
    },
  });
  if (!chat) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const { messages, ...rest } = chat;
  return NextResponse.json({
    chat: rest,
    messages: messages.map(toUIMessage),
  });
}

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    pinned: z.boolean().optional(),
    favorite: z.boolean().optional(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Nothing to update.",
  });

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireChatAccess(params.id, "chat:manage");
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  await prisma.chat.update({ where: { id: params.id }, data: parsed.data });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireChatAccess(params.id, "chat:manage");
  if (!guard.ok) return guard.response;

  await prisma.chat.delete({ where: { id: params.id } });
  void recordAudit({
    orgId: guard.orgId,
    actorId: guard.userId,
    action: "chat.delete",
    entityType: "chat",
    entityId: params.id,
  });
  return NextResponse.json({ ok: true });
}
