// Sidebar recency grouping — ChatGPT-style buckets.
import { differenceInCalendarDays, isSameDay, subDays } from "date-fns";

export interface RecencyGroup<T> {
  label: string;
  chats: T[];
}

const LABELS = {
  pinned: "Pinned",
  today: "Today",
  yesterday: "Yesterday",
  week: "Previous 7 days",
  month: "Previous 30 days",
  older: "Older",
} as const;

interface GroupableChat {
  pinned: boolean;
  lastMessageAt: string | Date;
}

// Input is expected sorted by lastMessageAt descending (the API's order).
// Pinned chats form their own leading group regardless of age.
export function groupChatsByRecency<T extends GroupableChat>(
  chats: T[],
  now: Date = new Date()
): RecencyGroup<T>[] {
  const buckets = new Map<string, T[]>();

  const push = (label: string, chat: T) => {
    const list = buckets.get(label);
    if (list) list.push(chat);
    else buckets.set(label, [chat]);
  };

  for (const chat of chats) {
    if (chat.pinned) {
      push(LABELS.pinned, chat);
      continue;
    }
    const at = new Date(chat.lastMessageAt);
    if (isSameDay(at, now)) push(LABELS.today, chat);
    else if (isSameDay(at, subDays(now, 1))) push(LABELS.yesterday, chat);
    else if (differenceInCalendarDays(now, at) <= 7) push(LABELS.week, chat);
    else if (differenceInCalendarDays(now, at) <= 30) push(LABELS.month, chat);
    else push(LABELS.older, chat);
  }

  const order: string[] = [
    LABELS.pinned,
    LABELS.today,
    LABELS.yesterday,
    LABELS.week,
    LABELS.month,
    LABELS.older,
  ];

  return order
    .filter((label) => buckets.has(label))
    .map((label) => ({ label, chats: buckets.get(label)! }));
}
