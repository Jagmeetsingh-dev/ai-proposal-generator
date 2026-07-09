// Auth crypto primitives: opaque tokens and password hashing.
//
// Tokens: 256 bits of entropy, base64url (43 chars). The raw token lives only
// in the user's cookie / emailed link; the database stores its SHA-256 hash,
// so a database leak exposes nothing directly usable.
//
// Passwords: bcryptjs (pure JS — no native binary headaches) at cost 11,
// ~150-300ms per hash — slow enough to resist offline cracking, fast enough
// for sign-in UX.
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

export const BCRYPT_COST = 11;

export function generateToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

// For timing-safe sign-in: when the email is unknown (or the account has no
// password), compare against this hash anyway so both paths cost one bcrypt.
let dummyHash: string | null = null;
export async function dummyVerify(password: string): Promise<void> {
  if (!dummyHash) {
    dummyHash = await bcrypt.hash(randomBytes(16).toString("hex"), BCRYPT_COST);
  }
  await bcrypt.compare(password, dummyHash);
}
