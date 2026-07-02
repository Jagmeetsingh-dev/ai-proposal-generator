import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/guard";

// Org-scoped project list for the dashboard. Returns a lightweight shape only —
// never the full document JSON blobs.

const STATUSES = ["draft", "generated", "finalized"] as const;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

export async function GET(req: Request) {
  const guard = await requireAuth("project:read");
  if (!guard.ok) return guard.response;
  const { orgId } = guard;

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() || undefined;
  const statusParam = url.searchParams.get("status") ?? undefined;
  const status = STATUSES.includes(statusParam as (typeof STATUSES)[number])
    ? statusParam
    : undefined;
  const cursor = url.searchParams.get("cursor") || undefined;
  const limitRaw = Number(url.searchParams.get("limit"));
  const limit = Math.min(
    MAX_LIMIT,
    Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : DEFAULT_LIMIT
  );

  const where: Prisma.ProjectWhereInput = {
    organizationId: orgId,
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { businessName: { contains: q, mode: "insensitive" } },
            { clientName: { contains: q, mode: "insensitive" } },
            { plan: { path: ["projectTitle"], string_contains: q } },
          ],
        }
      : {}),
  };

  // Fetch one extra row to detect whether another page exists.
  const rows = await prisma.project.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      businessName: true,
      clientName: true,
      status: true,
      createdAt: true,
    },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const items = page.map((p) => ({
    id: p.id,
    businessName: p.businessName,
    clientName: p.clientName,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
  }));

  return NextResponse.json({
    items,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  });
}
