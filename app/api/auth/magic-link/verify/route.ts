import { prisma } from "@/lib/db";
import { consumeAuthToken } from "@/lib/auth/tokens";
import { createSession } from "@/lib/auth/session";
import { authErrorRedirect, postAuthRedirect } from "@/lib/auth/http";

// Magic links find-or-create: clicking the link proves control of the inbox,
// so a new user arrives already verified.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const redirect = url.searchParams.get("redirect");

  const consumed = await consumeAuthToken("magic_link", token);
  if (!consumed) return authErrorRedirect("/sign-in", "magic_invalid");

  let user = await prisma.user.findUnique({
    where: { email: consumed.email },
    select: { id: true, emailVerifiedAt: true },
  });

  if (!user) {
    user = await prisma.user.create({
      data: { email: consumed.email, emailVerifiedAt: new Date() },
      select: { id: true, emailVerifiedAt: true },
    });
  } else if (!user.emailVerifiedAt) {
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });
  }

  await createSession(user.id);
  return postAuthRedirect(user.id, redirect);
}
