import { describe, expect, it } from "vitest";

import { groupChatsByRecency } from "@/lib/chat/grouping";

const NOW = new Date("2026-07-09T12:00:00Z");

function chat(id: string, lastMessageAt: string, pinned = false) {
  return { id, pinned, lastMessageAt };
}

describe("groupChatsByRecency", () => {
  it("buckets chats into ChatGPT-style groups, pinned first", () => {
    const groups = groupChatsByRecency(
      [
        chat("pinned-old", "2026-01-01T09:00:00Z", true),
        chat("today", "2026-07-09T08:00:00Z"),
        chat("yesterday", "2026-07-08T06:00:00Z"),
        chat("this-week", "2026-07-04T10:00:00Z"),
        chat("this-month", "2026-06-20T10:00:00Z"),
        chat("ancient", "2025-11-01T10:00:00Z"),
      ],
      NOW
    );

    expect(groups.map((g) => g.label)).toEqual([
      "Pinned",
      "Today",
      "Yesterday",
      "Previous 7 days",
      "Previous 30 days",
      "Older",
    ]);
    expect(groups[0].chats[0].id).toBe("pinned-old");
    expect(groups[1].chats[0].id).toBe("today");
  });

  it("omits empty groups and preserves input order within a group", () => {
    const groups = groupChatsByRecency(
      [chat("a", "2026-07-09T11:00:00Z"), chat("b", "2026-07-09T07:00:00Z")],
      NOW
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("Today");
    expect(groups[0].chats.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("returns nothing for no chats", () => {
    expect(groupChatsByRecency([], NOW)).toEqual([]);
  });
});
