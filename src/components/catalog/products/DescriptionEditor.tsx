"use client";

import { useEffect, useRef, type ClipboardEvent, type MouseEvent } from "react";
import { descriptionHtmlFromStored, plainTextToDescriptionHtml, sanitizeDescriptionHtml } from "@/lib/catalog/descriptionHtml";
import styles from "../shared/catalog.module.css";

const TOOLBAR: { label: string; command: string; value?: string }[] = [
  { label: "Heading 1", command: "formatBlock", value: "h1" },
  { label: "Heading 2", command: "formatBlock", value: "h2" },
  { label: "Heading 3", command: "formatBlock", value: "h3" },
  { label: "Paragraph", command: "formatBlock", value: "p" },
  { label: "Bullet points", command: "insertUnorderedList" },
];

export function DescriptionEditor({
  id,
  labelledBy,
  value,
  onChange,
}: {
  id: string;
  labelledBy: string;
  value: string;
  onChange: (html: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (!editorRef.current) return;
    const next = descriptionHtmlFromStored(value);
    if (!loaded.current) {
      editorRef.current.innerHTML = next;
      loaded.current = true;
      return;
    }
    if (sanitizeDescriptionHtml(editorRef.current.innerHTML) !== next) {
      editorRef.current.innerHTML = next;
    }
  }, [value]);

  function emit() {
    const html = editorRef.current?.innerHTML ?? "";
    onChange(sanitizeDescriptionHtml(html));
  }

  function run(command: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    emit();
  }

  function keepSelection(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    const insert = html ? sanitizeDescriptionHtml(html) : sanitizeDescriptionHtml(plainTextToDescriptionHtml(text));
    document.execCommand("insertHTML", false, insert);
    emit();
  }

  return (
    <div className={styles.descriptionEditor}>
      <div className={styles.descriptionToolbar} role="toolbar" aria-label="Description formatting">
        {TOOLBAR.map((item) => (
          <button
            key={item.label}
            type="button"
            className={styles.ghost}
            onMouseDown={keepSelection}
            onClick={() => run(item.command, item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        id={id}
        ref={editorRef}
        className={styles.descriptionSurface}
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-labelledby={labelledBy}
        onInput={emit}
        onBlur={emit}
        onPaste={onPaste}
        suppressContentEditableWarning
      />
    </div>
  );
}
