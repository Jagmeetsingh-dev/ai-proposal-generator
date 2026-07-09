import type { ExportBlock } from "@/lib/export/model";

export function renderMarkdown(blocks: ExportBlock[]): string {
  const out: string[] = [];
  for (const block of blocks) {
    switch (block.kind) {
      case "title":
        out.push(`# ${block.text}`);
        break;
      case "heading":
        out.push(`## ${block.text}`);
        break;
      case "paragraph":
        out.push(block.markdown);
        break;
      case "list":
        out.push(block.items.map((i) => `- ${i}`).join("\n"));
        break;
      case "table": {
        const header = `| ${block.columns.map((c) => c || " ").join(" | ")} |`;
        const divider = `| ${block.columns.map(() => "---").join(" | ")} |`;
        const rows = block.rows.map(
          (r) => `| ${r.map((c) => c.replace(/\|/g, "\\|")).join(" | ")} |`
        );
        out.push([header, divider, ...rows].join("\n"));
        break;
      }
    }
  }
  return `${out.join("\n\n")}\n`;
}
