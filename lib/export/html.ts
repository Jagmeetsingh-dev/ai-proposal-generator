import { parseInline } from "@/lib/export/inline";
import type { ExportBlock } from "@/lib/export/model";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineHtml(markdown: string): string {
  return parseInline(markdown)
    .map((run) => {
      let html = escapeHtml(run.text);
      if (run.code) html = `<code>${html}</code>`;
      if (run.bold) html = `<strong>${html}</strong>`;
      if (run.italic) html = `<em>${html}</em>`;
      if (run.href) html = `<a href="${escapeHtml(run.href)}">${html}</a>`;
      return html;
    })
    .join("");
}

export function renderHtml(blocks: ExportBlock[], title: string): string {
  const body: string[] = [];
  for (const block of blocks) {
    switch (block.kind) {
      case "title":
        body.push(`<h1>${escapeHtml(block.text)}</h1>`);
        break;
      case "heading":
        body.push(`<h2>${escapeHtml(block.text)}</h2>`);
        break;
      case "paragraph":
        body.push(`<p>${inlineHtml(block.markdown)}</p>`);
        break;
      case "list":
        body.push(
          `<ul>${block.items.map((i) => `<li>${inlineHtml(i)}</li>`).join("")}</ul>`
        );
        break;
      case "table": {
        const head = block.columns.some(Boolean)
          ? `<thead><tr>${block.columns
              .map((c) => `<th>${escapeHtml(c)}</th>`)
              .join("")}</tr></thead>`
          : "";
        const rows = block.rows
          .map(
            (r) =>
              `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`
          )
          .join("");
        body.push(`<table>${head}<tbody>${rows}</tbody></table>`);
        break;
      }
    }
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Georgia, 'Times New Roman', serif; max-width: 44rem; margin: 3rem auto; padding: 0 1.5rem; color: #2e2a25; line-height: 1.6; }
  h1 { font-size: 1.6rem; } h2 { font-size: 1.15rem; margin-top: 2rem; }
  table { border-collapse: collapse; width: 100%; margin: 0.75rem 0; font-size: 0.95rem; }
  th, td { border: 1px solid #ddd6cb; padding: 0.4rem 0.6rem; text-align: left; }
  th { background: #f5f1e8; }
  code { background: #f5f1e8; padding: 0.1rem 0.3rem; border-radius: 3px; font-size: 0.9em; }
</style>
</head>
<body>
${body.join("\n")}
</body>
</html>
`;
}
