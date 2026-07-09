import { NextResponse } from "next/server";

import { prisma, toJson } from "@/lib/db";
import { requireChatAccess } from "@/lib/guard";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireChatAccess(params.id, "chat:create");
  if (!guard.ok) return guard.response;

  const source = await prisma.chat.findUnique({
    where: { id: params.id },
    select: {
      title: true,
      projectId: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: { role: true, content: true, parts: true, projectId: true },
      },
    },
  });
  if (!source) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const copy = await prisma.chat.create({
    data: {
      organizationId: guard.orgId,
      createdById: guard.userId,
      title: `${source.title} (copy)`.slice(0, 120),
      projectId: source.projectId,
      messages: {
        create: source.messages.map((m) => ({
          role: m.role,
          content: m.content,
          parts: m.parts === null ? undefined : toJson(m.parts),
          projectId: m.projectId,
        })),
      },
    },
    select: { id: true },
  });

  return NextResponse.json({ id: copy.id }, { status: 201 });
}
