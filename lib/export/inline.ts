// Minimal inline-markdown tokenizer shared by the export serializers, so
// formatting added in the editor (bold/italic/code/links) survives export.

export interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  href?: string;
}

const PATTERN =
  /(\*\*(.+?)\*\*)|(\*(.+?)\*)|(_(.+?)_)|(`(.+?)`)|(\[(.+?)\]\((.+?)\))/;

export function parseInline(markdown: string): InlineRun[] {
  const runs: InlineRun[] = [];
  let rest = markdown;

  while (rest.length > 0) {
    const match = PATTERN.exec(rest);
    if (!match || match.index === undefined) {
      runs.push({ text: rest });
      break;
    }
    if (match.index > 0) {
      runs.push({ text: rest.slice(0, match.index) });
    }
    if (match[1]) runs.push({ text: match[2], bold: true });
    else if (match[3]) runs.push({ text: match[4], italic: true });
    else if (match[5]) runs.push({ text: match[6], italic: true });
    else if (match[7]) runs.push({ text: match[8], code: true });
    else if (match[9]) runs.push({ text: match[10], href: match[11] });
    rest = rest.slice(match.index + match[0].length);
  }

  return runs.filter((r) => r.text.length > 0);
}

// Plain-text projection (for .txt and table cells).
export function stripInline(markdown: string): string {
  return parseInline(markdown)
    .map((r) => r.text)
    .join("");
}
