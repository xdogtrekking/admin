"use client";

import { useId, useState, type FormEvent } from "react";
import {
  DEFAULT_TAG_BACKGROUND_COLOR,
  DEFAULT_TAG_TEXT_COLOR,
  normalizeHexColor,
  slugifyPageSlug,
  storefrontTagUrl,
  tagBackgroundColor,
  tagTextColor,
  validateTaxonomyPageSlug,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { OptionMenu } from "@/components/OptionMenu";
import { statusOptions } from "../shared/status";
import styles from "../shared/catalog.module.css";

export function TagForm({
  initial,
  busy,
  onCancel,
  onSave,
}: {
  initial: TagDoc | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: ProductStatus;
    sectionTitle: string | null;
    backgroundColor: string | null;
    textColor: string | null;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [sectionTitle, setSectionTitle] = useState(initial?.sectionTitle ?? initial?.name ?? "");
  const [sectionTitleTouched, setSectionTitleTouched] = useState(Boolean(initial));
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? "published");
  const [backgroundColor, setBackgroundColor] = useState(initial?.backgroundColor ?? "");
  const [textColor, setTextColor] = useState(initial?.textColor ?? "");
  const [error, setError] = useState("");
  const statusLabelId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    const slugCheck = validateTaxonomyPageSlug(pageSlug || name);
    if (!slugCheck.ok) {
      setError(slugCheck.error);
      return;
    }
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    const bg = normalizeHexColor(backgroundColor);
    const fg = normalizeHexColor(textColor);
    if (!bg.ok) {
      setError(bg.error);
      return;
    }
    if (!fg.ok) {
      setError(fg.error);
      return;
    }
    onSave({
      id: initial?.id,
      name: name.trim(),
      pageSlug: slugCheck.pageSlug,
      status,
      sectionTitle: sectionTitle.trim() || null,
      backgroundColor: bg.value,
      textColor: fg.value,
    });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2 className={styles.formTitle}>{initial ? "Edit tag" : "Add tag"}</h2>
      <div className={styles.fields}>
        <label className={styles.label}>
          Name
          <input
            className={styles.input}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (!slugTouched) setPageSlug(slugifyPageSlug(event.target.value));
              if (!sectionTitleTouched) setSectionTitle(event.target.value);
            }}
            required
          />
        </label>
        <label className={styles.label}>
          section title
          <input
            className={styles.input}
            value={sectionTitle}
            onChange={(event) => {
              setSectionTitleTouched(true);
              setSectionTitle(event.target.value);
            }}
          />
        </label>
        <label className={styles.label}>
          Page slug
          <input
            className={styles.input}
            value={pageSlug}
            onChange={(event) => {
              setSlugTouched(true);
              setPageSlug(event.target.value);
            }}
            required
          />
          <span className={styles.pathPreview}>{storefrontTagUrl(slugifyPageSlug(pageSlug) || "…")}</span>
        </label>
        <label className={styles.label}>
          Background colour
          <input className={styles.input} value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} placeholder={DEFAULT_TAG_BACKGROUND_COLOR} />
        </label>
        <label className={styles.label}>
          Text colour
          <input className={styles.input} value={textColor} onChange={(event) => setTextColor(event.target.value)} placeholder={DEFAULT_TAG_TEXT_COLOR} />
        </label>
        <div className={styles.label}>
          <span id={statusLabelId}>Status</span>
          <OptionMenu labelledBy={statusLabelId} value={status} options={statusOptions} onChange={(value) => setStatus(value as ProductStatus)} />
        </div>
        <div className={styles.label}>
          Preview
          <span
            className={styles.chip}
            style={{
              background: tagBackgroundColor(backgroundColor || null),
              color: tagTextColor(textColor || null),
            }}
          >
            {name.trim() || "tag"}
          </span>
        </div>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        <button type="button" className={styles.ghost} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className={styles.primary} disabled={busy}>
          {busy ? "Saving…" : "Save tag"}
        </button>
      </div>
    </form>
  );
}
