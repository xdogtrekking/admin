"use client";

import { useId, useState, type FormEvent } from "react";
import {
  slugifyPageSlug,
  storefrontCollectionUrl,
  validateTaxonomyPageSlug,
  type CollectionDoc,
  type PublishStatus,
} from "@/lib/catalog";
import { OptionMenu } from "@/components/OptionMenu";
import { statusOptions } from "../shared/status";
import styles from "../shared/catalog.module.css";

export function CollectionForm({
  initial,
  busy,
  onCancel,
  onSave,
}: {
  initial: CollectionDoc | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: PublishStatus;
    discountType: "percent" | "fixed";
    discountValue: number;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<PublishStatus>(initial?.status ?? "published");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">(initial?.discount.type ?? "percent");
  const [discountValue, setDiscountValue] = useState(String(initial?.discount.value ?? 10));
  const [error, setError] = useState("");
  const statusLabelId = useId();
  const discountLabelId = useId();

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
    const value = Number(discountValue);
    if (!Number.isFinite(value) || value < 0) {
      setError("Discount value must be a non-negative number.");
      return;
    }
    onSave({
      id: initial?.id,
      name: name.trim(),
      pageSlug: slugCheck.pageSlug,
      status,
      discountType,
      discountValue: value,
    });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2 className={styles.formTitle}>{initial ? "Edit Collections" : "Add Collections"}</h2>
      <div className={styles.fields}>
        <label className={styles.label}>
          Name
          <input
            className={styles.input}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (!slugTouched) setPageSlug(slugifyPageSlug(event.target.value));
            }}
            required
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
          <span className={styles.pathPreview}>{storefrontCollectionUrl(slugifyPageSlug(pageSlug) || "…")}</span>
        </label>
        <div className={styles.label}>
          <span id={discountLabelId}>Discount type</span>
          <OptionMenu
            labelledBy={discountLabelId}
            value={discountType}
            options={["percent", "fixed"]}
            onChange={(value) => setDiscountType(value as "percent" | "fixed")}
          />
        </div>
        <label className={styles.label}>
          Discount value
          <input className={styles.input} inputMode="numeric" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} />
        </label>
        <div className={styles.label}>
          <span id={statusLabelId}>Status</span>
          <OptionMenu labelledBy={statusLabelId} value={status} options={statusOptions} onChange={(value) => setStatus(value as PublishStatus)} />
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
          {busy ? "Saving…" : "Save Collections"}
        </button>
      </div>
    </form>
  );
}
