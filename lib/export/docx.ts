import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

import { parseInline } from "@/lib/export/inline";
import type { ExportBlock } from "@/lib/export/model";

function inlineChildren(markdown: string) {
  return parseInline(markdown).map((run) => {
    const text = new TextRun({
      text: run.text,
      bold: run.bold,
      italics: run.italic,
      font: run.code ? "Consolas" : undefined,
    });
    if (run.href) {
      return new ExternalHyperlink({ children: [text], link: run.href });
    }
    return text;
  });
}

export async function renderDocx(blocks: ExportBlock[]): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];

  for (const block of blocks) {
    switch (block.kind) {
      case "title":
        children.push(
          new Paragraph({
            text: block.text,
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.LEFT,
          })
        );
        break;
      case "heading":
        children.push(
          new Paragraph({
            text: block.text,
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 280, after: 120 },
          })
        );
        break;
      case "paragraph":
        children.push(
          new Paragraph({
            children: inlineChildren(block.markdown),
            spacing: { after: 160 },
          })
        );
        break;
      case "list":
        for (const item of block.items) {
          children.push(
            new Paragraph({
              children: inlineChildren(item),
              bullet: { level: 0 },
            })
          );
        }
        break;
      case "table": {
        const rows: TableRow[] = [];
        if (block.columns.some(Boolean)) {
          rows.push(
            new TableRow({
              children: block.columns.map(
                (col) =>
                  new TableCell({
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: col, bold: true })],
                      }),
                    ],
                  })
              ),
            })
          );
        }
        for (const row of block.rows) {
          rows.push(
            new TableRow({
              children: row.map(
                (cell) =>
                  new TableCell({ children: [new Paragraph({ text: cell })] })
              ),
            })
          );
        }
        children.push(
          new Table({
            rows,
            width: { size: 100, type: WidthType.PERCENTAGE },
          })
        );
        // Breathing room after tables.
        children.push(new Paragraph({ text: "" }));
        break;
      }
    }
  }

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
