import { stripInline } from "@/lib/export/inline";
import type { ExportBlock } from "@/lib/export/model";

export function renderText(blocks: ExportBlock[]): string {
  const out: string[] = [];
  for (const block of blocks) {
    switch (block.kind) {
      case "title":
        out.push(`${block.text.toUpperCase()}\n${"=".repeat(block.text.length)}`);
        break;
      case "heading":
        out.push(`${block.text}\n${"-".repeat(block.text.length)}`);
        break;
      case "paragraph":
        out.push(stripInline(block.markdown));
        break;
      case "list":
        out.push(block.items.map((i) => `  - ${stripInline(i)}`).join("\n"));
        break;
      case "table":
        out.push(
          [
            block.columns.some(Boolean) ? block.columns.join(" | ") : null,
            ...block.rows.map((r) => r.join(" | ")),
          ]
            .filter((line): line is string => line !== null)
            .join("\n")
        );
        break;
    }
  }
  return `${out.join("\n\n")}\n`;
}
