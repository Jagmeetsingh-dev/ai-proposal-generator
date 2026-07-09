import { prisma } from "@/lib/db";
import { consumeAuthToken } from "@/lib/auth/tokens";
import { createSession } from "@/lib/auth/session";
import { authErrorRedirect, postAuthRedirect } from "@/lib/auth/http";

// Emailed link — the single-use 256-bit token is the credential.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const redirect = url.searchParams.get("redirect");

  const consumed = await consumeAuthToken("verify_email", token);
  if (!consumed) return authErrorRedirect("/verify-email", "invalid");

  const user = consumed.userId
    ? await prisma.user.findUnique({
        where: { id: consumed.userId },
        select: { id: true, emailVerifiedAt: true },
      })
    : await prisma.user.findUnique({
        where: { email: consumed.email },
        select: { id: true, emailVerifiedAt: true },
      });
  if (!user) return authErrorRedirect("/verify-email", "invalid");

  if (!user.emailVerifiedAt) {
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });
  }

  await createSession(user.id);
  return postAuthRedirect(user.id, redirect);
}
