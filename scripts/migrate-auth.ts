/*
  One-time auth cutover data migration:
    1. Stamp emailVerifiedAt on all pre-existing users (they were verified via
       the previous auth provider / Google sign-in).
    2. Optionally seed a password for one account so it can sign in
       immediately after cutover:
         SEED_USER_EMAIL=jagmeet@calligoai.com SEED_USER_PASSWORD=... npx tsx scripts/migrate-auth.ts
       (or pass as argv: npx tsx scripts/migrate-auth.ts <email> <password>)

  Idempotent — safe to re-run.
*/
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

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

async function main() {
  const verified = await prisma.user.updateMany({
    where: { emailVerifiedAt: null, email: { not: null } },
    data: { emailVerifiedAt: new Date() },
  });
  console.log(`Marked ${verified.count} existing user(s) as email-verified.`);

  const seedEmail = process.env.SEED_USER_EMAIL ?? process.argv[2];
  const seedPassword = process.env.SEED_USER_PASSWORD ?? process.argv[3];
  if (seedEmail && seedPassword) {
    const passwordHash = await bcrypt.hash(seedPassword, 11);
    const updated = await prisma.user.updateMany({
      where: { email: seedEmail },
      data: { passwordHash },
    });
    console.log(
      updated.count === 1
        ? `Seeded password for ${seedEmail}.`
        : `No user found with email ${seedEmail} — nothing seeded.`
    );
  } else {
    console.log("No SEED_USER_EMAIL/PASSWORD provided — skipping password seed.");
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
