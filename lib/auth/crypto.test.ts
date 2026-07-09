import { describe, expect, it } from "vitest";

import {
  generateToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "@/lib/auth/crypto";

describe("tokens", () => {
  it("generates 43-char base64url tokens, unique per call", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.token).not.toBe(b.token);
    expect(a.tokenHash).not.toBe(b.tokenHash);
  });

  it("hashToken is deterministic sha256 hex and matches generateToken's hash", () => {
    const { token, tokenHash } = generateToken();
    expect(hashToken(token)).toBe(tokenHash);
    expect(tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("passwords", () => {
  it("hashes and verifies a password roundtrip", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash).not.toContain("correct horse");
    await expect(
      verifyPassword("correct horse battery staple", hash)
    ).resolves.toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("right-password");
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
  });
});
