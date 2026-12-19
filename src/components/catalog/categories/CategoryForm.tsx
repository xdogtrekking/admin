"use client";

import { useId, useState, type FormEvent } from "react";
import {
  CATEGORY_ICON_IDS,
  DEFAULT_CATEGORY_ICON,
  categoryIcon,
  normalizeCategoryIcon,
  slugifyPageSlug,
  storefrontCategoryUrl,
  validateTaxonomyPageSlug,
  type CategoryDoc,
  type CategoryIconId,
  type ProductStatus,
} from "@/lib/catalog";
import { OptionMenu } from "@/components/OptionMenu";
import { statusOptions } from "../shared/status";
import { CategoryIcon } from "./CategoryIcon";
import styles from "../shared/catalog.module.css";

function categoryIconLabel(id: CategoryIconId): string {
  return id
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function CategoryForm({
  initial,
  busy,
  onCancel,
  onSave,
}: {
  initial: CategoryDoc | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: ProductStatus;
    icon: string | null;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? "published");
  const [icon, setIcon] = useState<CategoryIconId>(categoryIcon(initial?.icon));
  const [iconQuery, setIconQuery] = useState("");
  const [error, setError] = useState("");
  const statusLabelId = useId();
  const iconSearchId = useId();
  const iconNeedle = iconQuery.trim().toLowerCase();
  const visibleIcons = CATEGORY_ICON_IDS.filter((id) => `${id}.svg`.includes(iconNeedle));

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
    const iconCheck = normalizeCategoryIcon(icon);
    if (!iconCheck.ok) {
      setError(iconCheck.error);
      return;
    }
    onSave({
      id: initial?.id,
      name: name.trim(),
      pageSlug: slugCheck.pageSlug,
      status,
      icon: iconCheck.value,
    });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2 className={styles.formTitle}>{initial ? "Edit category" : "Add category"}</h2>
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
          <span className={styles.pathPreview}>{storefrontCategoryUrl(slugifyPageSlug(pageSlug) || "…")}</span>
        </label>
        <div className={styles.label}>
          Icon
          <label className={styles.label} htmlFor={iconSearchId}>
            Search icons
            <input
              id={iconSearchId}
              className={styles.input}
              type="search"
              value={iconQuery}
              onChange={(event) => setIconQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
              autoComplete="off"
            />
          </label>
          <div className={styles.iconPicker} role="radiogroup" aria-label="Category icon">
            {visibleIcons.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                className={styles.iconChoice}
                aria-checked={icon === id}
                aria-label={categoryIconLabel(id)}
                onClick={() => setIcon(id)}
              >
                <CategoryIcon name={id} size={16} />
              </button>
            ))}
          </div>
          <span className={styles.hint}>Default is {DEFAULT_CATEGORY_ICON} when none is stored.</span>
        </div>
        <div className={styles.label}>
          <span id={statusLabelId}>Status</span>
          <OptionMenu labelledBy={statusLabelId} value={status} options={statusOptions} onChange={(value) => setStatus(value as ProductStatus)} />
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
          {busy ? "Saving…" : "Save category"}
        </button>
      </div>
    </form>
  );
}
