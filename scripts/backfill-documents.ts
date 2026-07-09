/*
  One-time backfill: lift legacy Project JSON document columns
  (proposal/sow/contract/invoice) into Document rows.

  Idempotent — a docType that already has a Document row is skipped, so it is
  safe to re-run. Legacy columns are left untouched (they are dropped in a
  later migration once every project reads cleanly from Document rows).

  Run with the dev server stopped:
    npx tsx scripts/backfill-documents.ts
*/
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

// Minimal .env loader (scripts run outside Next.js, which normally loads it).
try {
  const envFile = readFileSync(resolve(process.cwd(), ".env"), "utf8");
  for (const line of envFile.split(/\r?\n/)) {
    const match = /^\s*([\w.]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) {
      process.env[key] = raw.replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // No .env — rely on the ambient environment.
}

const prisma = new PrismaClient();

const DOC_TYPES = ["proposal", "sow", "contract", "invoice"] as const;

async function main() {
  const projects = await prisma.project.findMany({
    where: {
      OR: DOC_TYPES.map((t) => ({ [t]: { not: null } })),
    },
    select: {
      id: true,
      organizationId: true,
      proposal: true,
      sow: true,
      contract: true,
      invoice: true,
      documents: { select: { docType: true } },
    },
  });

  let created = 0;
  let skipped = 0;

  for (const project of projects) {
    const existingTypes = new Set(project.documents.map((d) => d.docType));

    for (const docType of DOC_TYPES) {
      const content = project[docType];
      if (content === null || existingTypes.has(docType)) {
        if (content !== null) skipped++;
        continue;
      }
      const title =
        typeof content === "object" &&
        content !== null &&
        "title" in content &&
        typeof content.title === "string"
          ? content.title
          : docType;

      await prisma.document.create({
        data: {
          projectId: project.id,
          organizationId: project.organizationId,
          docType,
          title,
          content,
        },
      });
      created++;
    }
  }

  console.log(
    `Backfill complete: ${projects.length} projects scanned, ${created} documents created, ${skipped} already migrated.`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
