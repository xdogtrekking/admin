"use client";

import { useId, useState, type FormEvent } from "react";
import {
  isHttpsUrl,
  slugifyPageSlug,
  storefrontCollectionUrl,
  validateTaxonomyPageSlug,
  type CollectionDoc,
  type ProductDoc,
  type ProductStatus,
} from "@/lib/catalog";
import { OptionMenu } from "@/components/OptionMenu";
import { ShareImageChoice, assetMatchesShareUrl, shareChoiceReady, shareUrlForAsset } from "../shared/ShareImageChoice";
import { statusOptions } from "../shared/status";
import styles from "../shared/catalog.module.css";

export function CollectionForm({
  initial,
  products,
  busy,
  onCancel,
  onSave,
}: {
  initial: CollectionDoc | null;
  products: ProductDoc[];
  busy: boolean;
  onCancel: () => void;
  onSave: (draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: ProductStatus;
    discountType: "percent" | "fixed";
    discountValue: number;
    ogImageUrl: string;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? "published");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">(initial?.discount.type ?? "percent");
  const [discountValue, setDiscountValue] = useState(String(initial?.discount.value ?? 10));
  const memberPhotos = products.flatMap((product) => {
    if (!initial || !product.collectionIds.includes(initial.id)) return [];
    return product.assets.flatMap((asset, index) => {
      if (asset.type !== "photo") return [];
      const preview = asset.listingUrl || asset.url;
      if (!isHttpsUrl(preview)) return [];
      return [{
        key: `${product.id}:${index}`,
        preview,
        label: `${product.name || product.pageSlug} photo ${index + 1}`,
        url: shareUrlForAsset(asset),
        asset,
      }];
    });
  });
  const [shareKey, setShareKey] = useState(() => {
    const matched = memberPhotos.find((photo) => assetMatchesShareUrl(photo.asset, initial?.ogImageUrl ?? ""));
    return matched?.key ?? (initial?.ogImageUrl ? "stored" : "");
  });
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
    const chosen = memberPhotos.find((photo) => photo.key === shareKey);
    const storedUrl = initial?.ogImageUrl ?? "";
    if (!shareChoiceReady(shareKey, memberPhotos.map((photo) => photo.key), storedUrl)) {
      setError("Choose which image is the share preview.");
      return;
    }
    const ogImageUrl = chosen?.url || (shareKey === "stored" ? storedUrl : "");
    onSave({
      id: initial?.id,
      name: name.trim(),
      pageSlug: slugCheck.pageSlug,
      status,
      discountType,
      discountValue: value,
      ogImageUrl,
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
          <OptionMenu labelledBy={statusLabelId} value={status} options={statusOptions} onChange={(value) => setStatus(value as ProductStatus)} />
        </div>
      </div>
      <ShareImageChoice
        options={[
          ...(shareKey === "stored" && initial?.ogImageUrl
            ? [{ key: "stored", preview: initial.ogImageUrl, label: "Current share image" }]
            : []),
          ...memberPhotos.map(({ key, preview, label }) => ({ key, preview, label })),
        ]}
        value={shareKey}
        onChange={setShareKey}
        emptyHint="Tick this collection on a product that has a photo, then choose that image."
      />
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
