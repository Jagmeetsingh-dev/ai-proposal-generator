import { NextResponse } from "next/server";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

import * as Sentry from "@sentry/nextjs";

import { prisma, toJson } from "@/lib/db";
import { requireChatAccess } from "@/lib/guard";
import { getStreamModel } from "@/lib/ai/streamClient";
import { CHAT_SYSTEM } from "@/lib/ai/chatPrompt";
import { deriveChatTitle, uiMessageText } from "@/lib/chat/messages";

export const maxDuration = 60;

interface ChatRequestBody {
  id?: string;
  chatId?: string;
  trigger?: string;
  messages?: UIMessage[];
}

export async function POST(req: Request) {
  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const chatId = body.chatId ?? body.id;
  const messages = body.messages;
  if (!chatId || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const guard = await requireChatAccess(chatId, "chat:create");
  if (!guard.ok) return guard.response;

  // Persist the newest user turn (skip regenerations — that turn is already
  // stored from the original submit).
  const last = messages[messages.length - 1];
  if (last?.role === "user" && body.trigger !== "regenerate-message") {
    await prisma.message.create({
      data: {
        chatId,
        role: "user",
        content: uiMessageText(last),
        parts: toJson(last.parts),
      },
    });
  }

  const result = streamText({
    model: getStreamModel(),
    system: CHAT_SYSTEM,
    messages: convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse({
    onError: (error) =>
      error instanceof Error ? error.message : "The model call failed.",
    onFinish: async ({ responseMessage }) => {
      try {
        await prisma.message.create({
          data: {
            chatId,
            role: "assistant",
            content: uiMessageText(responseMessage),
            parts: toJson(responseMessage.parts),
          },
        });

        const chat = await prisma.chat.findUnique({
          where: { id: chatId },
          select: { title: true },
        });
        const firstUserText =
          messages.find((m) => m.role === "user") ?? undefined;
        const title =
          chat?.title === "New chat" && firstUserText
            ? deriveChatTitle(uiMessageText(firstUserText))
            : undefined;

        await prisma.chat.update({
          where: { id: chatId },
          data: { lastMessageAt: new Date(), ...(title ? { title } : {}) },
        });
      } catch (err) {
        console.error("[chat] failed to persist assistant turn:", err);
        Sentry.captureException(err);
      }
    },
  });
}
