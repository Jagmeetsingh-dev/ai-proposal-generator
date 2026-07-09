import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/guard";

const GROUP_LIMIT = 5;

// Spotlight search across the org's projects, chats, messages, documents,
// and templates. ILIKE backed by pg_trgm GIN indexes.
export async function GET(req: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;
  const orgId = guard.orgId;

  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({
      projects: [],
      chats: [],
      messages: [],
      documents: [],
      templates: [],
    });
  }

  const contains = { contains: q, mode: "insensitive" as const };

  const [projects, chats, messages, documents, templates] = await Promise.all([
    prisma.project.findMany({
      where: {
        organizationId: orgId,
        OR: [{ businessName: contains }, { clientName: contains }],
      },
      orderBy: { updatedAt: "desc" },
      take: GROUP_LIMIT,
      select: {
        id: true,
        businessName: true,
        clientName: true,
        status: true,
      },
    }),
    prisma.chat.findMany({
      where: { organizationId: orgId, title: contains },
      orderBy: { lastMessageAt: "desc" },
      take: GROUP_LIMIT,
      select: { id: true, title: true, status: true },
    }),
    prisma.message.findMany({
      where: { chat: { organizationId: orgId }, content: contains },
      orderBy: { createdAt: "desc" },
      take: GROUP_LIMIT,
      select: { id: true, chatId: true, content: true },
    }),
    prisma.document.findMany({
      where: { organizationId: orgId, title: contains },
      orderBy: { updatedAt: "desc" },
      take: GROUP_LIMIT,
      select: { id: true, title: true, docType: true, projectId: true },
    }),
    prisma.template.findMany({
      where: {
        organizationId: null,
        OR: [{ name: contains }, { description: contains }],
      },
      orderBy: { sortOrder: "asc" },
      take: GROUP_LIMIT,
      select: { key: true, name: true, status: true },
    }),
  ]);

  return NextResponse.json({
    projects,
    chats,
    messages: messages.map((m) => ({
      id: m.id,
      chatId: m.chatId,
      snippet: snippetAround(m.content, q),
    })),
    documents,
    templates,
  });
}

function snippetAround(content: string, q: string): string {
  const index = content.toLowerCase().indexOf(q.toLowerCase());
  const start = Math.max(0, (index === -1 ? 0 : index) - 30);
  const raw = content.slice(start, start + 90).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${raw}${start + 90 < content.length ? "…" : ""}`;
}
