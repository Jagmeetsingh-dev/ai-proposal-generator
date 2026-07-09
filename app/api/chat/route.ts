import { NextResponse } from "next/server";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  type UIMessage,
  type UIMessageStreamWriter,
} from "ai";

import * as Sentry from "@sentry/nextjs";

import { prisma, toJson } from "@/lib/db";
import { requireChatAccess } from "@/lib/guard";
import { getStreamModel } from "@/lib/ai/streamClient";
import { buildChatSystem } from "@/lib/ai/chatPrompt";
import { deriveChatTitle, uiMessageText } from "@/lib/chat/messages";
import { briefSchema, briefToolSchema } from "@/lib/validation/brief";
import { createProjectFromBrief } from "@/lib/project";
import { checkQuota, recordUsage } from "@/lib/billing/quota";

// A full turn can include the plan + four document generations.
export const maxDuration = 300;

interface ChatRequestBody {
  id?: string;
  chatId?: string;
  trigger?: string;
  messages?: UIMessage[];
}

function makeSubmitBrief(
  writer: UIMessageStreamWriter,
  ctx: { orgId: string; userId: string; chatId: string }
) {
  return tool({
    description:
      "Generate the full document suite (proposal, scope of work, contract, invoice) from a COMPLETE brief. Call only when every required detail has been collected from the user.",
    inputSchema: briefToolSchema,
    execute: async (input) => {
      // Belt and braces: rerun the full form schema (cross-field rules).
      const parsed = briefSchema.safeParse(input);
      if (!parsed.success) {
        return {
          ok: false as const,
          validationErrors: parsed.error.issues.map(
            (i) => `${i.path.join(".")}: ${i.message}`
          ),
        };
      }

      const quota = await checkQuota(ctx.orgId, "generation");
      if (!quota.allowed) {
        return {
          ok: false as const,
          error:
            "The organization has reached its monthly generation limit. Ask an admin to upgrade the plan.",
        };
      }

      const progressId = `gen-${Date.now()}`;
      const done: string[] = [];
      const writeProgress = (failed?: string) =>
        writer.write({
          type: "data-generation-progress",
          id: progressId,
          data: { done: [...done], failed: failed ?? null },
        });

      writeProgress();
      try {
        const { projectId, documents } = await createProjectFromBrief(
          parsed.data,
          ctx,
          (step) => {
            done.push(step);
            writeProgress();
          }
        );

        // Link this chat to its project for organization + recovery.
        await prisma.chat.update({
          where: { id: ctx.chatId },
          data: { projectId },
        });

        writer.write({
          type: "data-generated-documents",
          id: `docs-${projectId}`,
          data: { projectId, documents },
        });

        return {
          ok: true as const,
          projectId,
          documents: documents.map((d) => d.title),
        };
      } catch (err) {
        console.error("[chat] generation failed:", err);
        Sentry.captureException(err);
        const message =
          err instanceof Error ? err.message : "Generation failed.";
        writeProgress(message);
        return { ok: false as const, error: message };
      }
    },
  });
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
  const { orgId, userId } = guard;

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
    void recordUsage(orgId, userId, "chat_message");
  }

  const stream = createUIMessageStream({
    originalMessages: messages,
    execute: ({ writer }) => {
      const result = streamText({
        model: getStreamModel(),
        system: buildChatSystem(),
        messages: convertToModelMessages(messages),
        tools: {
          submit_brief: makeSubmitBrief(writer, { orgId, userId, chatId }),
        },
        // Room for: tool call → (validation retry) → closing text.
        stopWhen: stepCountIs(4),
      });
      writer.merge(result.toUIMessageStream());
    },
    onFinish: async ({ responseMessage }) => {
      try {
        const generated = responseMessage.parts.find(
          (part) => part.type === "data-generated-documents"
        ) as { data?: { projectId?: string } } | undefined;

        await prisma.message.create({
          data: {
            chatId,
            role: "assistant",
            content: uiMessageText(responseMessage),
            parts: toJson(responseMessage.parts),
            projectId: generated?.data?.projectId ?? null,
          },
        });

        const chat = await prisma.chat.findUnique({
          where: { id: chatId },
          select: { title: true },
        });
        const firstUserMessage = messages.find((m) => m.role === "user");
        const title =
          chat?.title === "New chat" && firstUserMessage
            ? deriveChatTitle(uiMessageText(firstUserMessage))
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
    onError: (error) =>
      error instanceof Error ? error.message : "The model call failed.",
  });

  return createUIMessageStreamResponse({ stream });
}
