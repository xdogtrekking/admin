"use client";

import { useEffect, useRef, type ClipboardEvent, type MouseEvent } from "react";
import { descriptionHtmlFromStored, plainTextToDescriptionHtml, sanitizeDescriptionHtml } from "@/lib/catalog/descriptionHtml";
import { Icon } from "@/components/Icon";
import { Shimmer } from "@/components/Shimmer";
import styles from "../shared/catalog.module.css";

const TOOLBAR: { label: string; mark: string; command: string; value?: string; icon?: "menu" }[] = [
  { label: "Heading 1", mark: "H1", command: "formatBlock", value: "h1" },
  { label: "Heading 2", mark: "H2", command: "formatBlock", value: "h2" },
  { label: "Heading 3", mark: "H3", command: "formatBlock", value: "h3" },
  { label: "Paragraph", mark: "P", command: "formatBlock", value: "p" },
  { label: "Bullet points", mark: "", command: "insertUnorderedList", icon: "menu" },
];

export function DescriptionEditor({
  id,
  labelledBy,
  value,
  onChange,
  readOnly = false,
  generating = false,
  generateDisabled = false,
  onGenerate,
}: {
  id: string;
  labelledBy: string;
  value: string;
  onChange: (html: string) => void;
  readOnly?: boolean;
  generating?: boolean;
  generateDisabled?: boolean;
  onGenerate: () => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (readOnly) {
      loaded.current = false;
      return;
    }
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
  }, [value, readOnly]);

  function emit() {
    if (readOnly) return;
    const html = editorRef.current?.innerHTML ?? "";
    onChange(sanitizeDescriptionHtml(html));
  }

  function run(command: string, commandValue?: string) {
    if (readOnly) return;
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    emit();
  }

  function keepSelection(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    if (readOnly) return;
    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    const insert = html ? sanitizeDescriptionHtml(html) : sanitizeDescriptionHtml(plainTextToDescriptionHtml(text));
    document.execCommand("insertHTML", false, insert);
    emit();
  }

  return (
    <div className={styles.descriptionEditor} aria-busy={readOnly || undefined}>
      <div className={styles.descriptionToolbar} role="toolbar" aria-label="Description formatting">
        {TOOLBAR.map((item) => (
          <button
            key={item.label}
            type="button"
            className={styles.descriptionTool}
            aria-label={item.label}
            disabled={readOnly}
            onMouseDown={keepSelection}
            onClick={() => run(item.command, item.value)}
          >
            {item.icon ? <Icon name={item.icon} size={18} /> : item.mark}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.descriptionTool} ${styles.descriptionGenerate}`}
          aria-label={generating ? "Generating description" : "Generate with AI"}
          aria-busy={generating}
          disabled={generateDisabled}
          onClick={onGenerate}
        >
          <Icon name="ai-generate-text" size={18} />
        </button>
      </div>
      <div className={styles.descriptionField}>
        {readOnly ? (
          <div
            id={id}
            className={`${styles.descriptionSurface} ${styles.descriptionHold}`}
            role="status"
            aria-labelledby={labelledBy}
            aria-busy="true"
          >
            <Shimmer width="46%" />
            <Shimmer width="92%" />
            <Shimmer width="78%" />
            <div className={styles.descriptionHoldBullet}>
              <Shimmer width="70%" />
            </div>
            <div className={styles.descriptionHoldBullet}>
              <Shimmer width="62%" />
            </div>
          </div>
        ) : (
          <div
            id={id}
            ref={editorRef}
            className={styles.descriptionSurface}
            contentEditable={!readOnly}
            role="textbox"
            aria-multiline="true"
            aria-labelledby={labelledBy}
            onInput={emit}
            onBlur={emit}
            onPaste={onPaste}
            suppressContentEditableWarning
          />
        )}
      </div>
    </div>
  );
}
