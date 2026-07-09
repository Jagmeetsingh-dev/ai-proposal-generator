"use client";

import * as React from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "tiptap-markdown";
import {
  Bold,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Underline as UnderlineIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/*
  Rich editor for ONE section body. The canonical document shape keeps body as
  a string — this editor speaks markdown in and out, so plain prose stays
  plain and formatting survives persistence. Plan-derived tables live outside
  the editor entirely and can never be corrupted by it.

  Undo/redo is TipTap history (Ctrl+Z / Ctrl+Y), session-scoped per section.
*/
export function SectionRichEditor({
  value,
  onChange,
  readOnly = false,
  placeholder = "Write…",
}: {
  value: string;
  onChange: (markdown: string) => void;
  readOnly?: boolean;
  placeholder?: string;
}) {
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    editable: !readOnly,
    immediatelyRender: false,
    extensions: [
      // StarterKit v3 bundles underline + link.
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        horizontalRule: false,
        link: { openOnClick: false },
      }),
      Placeholder.configure({ placeholder }),
      Markdown.configure({ html: false, transformPastedText: true }),
    ],
    content: value,
    onUpdate: ({ editor: e }) => {
      onChangeRef.current(getMarkdown(e));
    },
    editorProps: {
      attributes: {
        class:
          "focus:outline-none min-h-[1.5rem] text-[15px] leading-relaxed text-foreground/90 [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
      },
    },
  });

  // External value changes (AI apply, version restore) → reset the editor.
  React.useEffect(() => {
    if (!editor) return;
    if (value !== getMarkdown(editor)) {
      editor.commands.setContent(value);
    }
  }, [value, editor]);

  React.useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [readOnly, editor]);

  const setLink = React.useCallback(() => {
    if (!editor) return;
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const url = window.prompt("Link URL");
    if (url) {
      editor.chain().focus().setLink({ href: url }).run();
    }
  }, [editor]);

  return (
    <div className="rounded-sm transition-colors focus-within:bg-accent/30">
      {editor && !readOnly && (
        <BubbleMenu
          editor={editor}
          className="flex items-center gap-0.5 rounded-lg border bg-popover p-1 font-sans shadow-raised"
        >
          <MarkButton
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
            label="Bold"
          >
            <Bold className="h-3.5 w-3.5" />
          </MarkButton>
          <MarkButton
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            label="Italic"
          >
            <Italic className="h-3.5 w-3.5" />
          </MarkButton>
          <MarkButton
            active={editor.isActive("underline")}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            label="Underline"
          >
            <UnderlineIcon className="h-3.5 w-3.5" />
          </MarkButton>
          <MarkButton
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            label="Bullet list"
          >
            <List className="h-3.5 w-3.5" />
          </MarkButton>
          <MarkButton
            active={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            label="Numbered list"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </MarkButton>
          <MarkButton
            active={editor.isActive("link")}
            onClick={setLink}
            label={editor.isActive("link") ? "Remove link" : "Add link"}
          >
            {editor.isActive("link") ? (
              <Link2Off className="h-3.5 w-3.5" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
          </MarkButton>
        </BubbleMenu>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

// tiptap-markdown attaches its storage untyped; keep the cast in one place.
function getMarkdown(editor: Editor): string {
  return (
    editor.storage as unknown as { markdown: { getMarkdown(): string } }
  ).markdown.getMarkdown();
}

function MarkButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "rounded p-1.5 transition-colors hover:bg-accent",
        active && "bg-secondary text-primary"
      )}
    >
      {children}
    </button>
  );
}
