import { Prisma, PrismaClient } from "@prisma/client";

import { env } from "@/lib/env";

// Prisma singleton — avoids exhausting connections during Next.js HMR.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// The document columns (plan, proposal, sow, contract, invoice) are native
// Postgres JSON. Prisma (de)serializes them for us — there is no manual
// JSON.parse/stringify anymore. The two helpers below are pure type adapters
// that bridge Prisma's broad Json types and the app's document types; they do
// NOT serialize.

// Read side: cast a stored Json value to the caller's document type.
export function asJson<T>(value: unknown): T | null {
  return (value ?? null) as T | null;
}

// Write side: hand an object to Prisma as a Json input value. Prisma's
// InputJsonValue rejects `undefined` on optional fields, which our Zod-inferred
// document types permit, so this cast is the standard escape hatch.
export function toJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}
