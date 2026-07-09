import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";
import { syncClerkToDb, getAuthContext } from "@/lib/auth";
import { roleCan } from "@/lib/permissions";
import { toUIMessage } from "@/lib/chat/messages";
import { ChatView } from "@/components/chat/ChatView";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Chat — Proposal Generator",
};

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { prompt?: string };
}) {
  await syncClerkToDb();
  const { orgId } = await getAuthContext();

  // Tenant scope: a chat outside the caller's org reads as "not found".
  const chat = await prisma.chat.findFirst({
    where: { id: params.id, organizationId: orgId },
    select: {
      id: true,
      title: true,
      projectId: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: { id: true, role: true, content: true, parts: true },
      },
    },
  });
  if (!chat) notFound();

  const { orgRole } = await auth();
  const canChat = roleCan(orgRole, "chat:create");

  return (
    <ChatView
      chatId={chat.id}
      initialMessages={chat.messages.map(toUIMessage)}
      canChat={canChat}
      initialPrompt={
        typeof searchParams.prompt === "string"
          ? searchParams.prompt.slice(0, 500)
          : undefined
      }
    />
  );
}
