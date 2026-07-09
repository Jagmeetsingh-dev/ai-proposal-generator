// Single-use email tokens: verification, magic links, password resets.
import { prisma } from "@/lib/db";
import { generateToken, hashToken } from "@/lib/auth/crypto";

export const TOKEN_TTL_MS = {
  verify_email: 24 * 60 * 60 * 1000,
  magic_link: 15 * 60 * 1000,
  password_reset: 60 * 60 * 1000,
} as const;

export type AuthTokenType = keyof typeof TOKEN_TTL_MS;

// Returns the RAW token (for the emailed link); only its hash is stored.
export async function createAuthToken(
  type: AuthTokenType,
  email: string,
  userId?: string | null
): Promise<string> {
  const { token, tokenHash } = generateToken();
  await prisma.authToken.create({
    data: {
      tokenHash,
      type,
      email: email.toLowerCase(),
      userId: userId ?? null,
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS[type]),
    },
  });
  return token;
}

// Atomic single-use consumption: the conditional updateMany means two
// concurrent requests with the same token can never both succeed (no TOCTOU).
export async function consumeAuthToken(
  type: AuthTokenType,
  token: string
): Promise<{ email: string; userId: string | null } | null> {
  const tokenHash = hashToken(token);

  const claimed = await prisma.authToken.updateMany({
    where: { tokenHash, type, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return null;

  const row = await prisma.authToken.findUnique({
    where: { tokenHash },
    select: { email: true, userId: true },
  });
  return row ? { email: row.email, userId: row.userId } : null;
}
