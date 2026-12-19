"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  computeSortPrice,
  isCatalogId,
  isCatalogImageFile,
  isHttpsUrl,
  listingPhotoFromFile,
  keptAssetDrafts,
  newCatalogId,
  prepareProductMedia,
  sharePhotoFromBlob,
  SHARE_PHOTO_MAX_BYTES,
  slugifyPageSlug,
  storefrontProductUrl,
  validateProductPageSlug,
  type AssetType,
  type CategoryDoc,
  type CollectionDoc,
  type DayPrice,
  type ProductDoc,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { Icon } from "@/components/Icon";
import { OptionMenu } from "@/components/OptionMenu";
import { MembershipChecks } from "../shared/MembershipChecks";
import { ShareImageChoice, assetMatchesShareUrl, shareChoiceReady, shareUrlForAsset } from "../shared/ShareImageChoice";
import { nowIso, statusOptions } from "../shared/status";
import styles from "../shared/catalog.module.css";
const assetTypes: AssetType[] = ["photo", "videoShort", "videoLong", "youtube"];

const defaultDayRows: DayPrice[] = [
  { days: 2, price: 0 },
  { days: 3, price: 0 },
  { days: 4, price: 0 },
  { days: 10, price: 0 },
];

type DayDraft = { days: string; price: string; discountedPrice: string };
type AssetDraft = {
  key: string;
  type: AssetType;
  url: string;
  listingUrl: string;
  shareUrl: string;
  photoFile: File | null;
  listingBlob: Blob | null;
  shareBlob: Blob | null;
  listingPreview: string;
  pdpPreview: string;
  sharePreview: string;
  shareBytes: number | null;
};

function shareSizeLabel(bytes: number | null): string {
  if (bytes == null) return "";
  const kb = bytes / 1024;
  const shown = kb >= 10 ? String(Math.round(kb)) : kb.toFixed(1);
  return `${shown} KB`;
}

function parseOfferedDays(value: string): number[] | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const days: number[] = [];
  for (const part of trimmed.split(/[,\s]+/).filter(Boolean)) {
    const next = Number(part);
    if (!Number.isInteger(next) || next <= 0) return [];
    days.push(next);
  }
  return days;
}

function emptyAsset(type: AssetType = "photo"): AssetDraft {
  return {
    key: newCatalogId(),
    type,
    url: "",
    listingUrl: "",
    shareUrl: "",
    photoFile: null,
    listingBlob: null,
    shareBlob: null,
    listingPreview: "",
    pdpPreview: "",
    sharePreview: "",
    shareBytes: null,
  };
}

function revokePreview(url: string) {
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}

function revokeAssetPreviews(asset: AssetDraft) {
  revokePreview(asset.listingPreview);
  revokePreview(asset.pdpPreview);
  revokePreview(asset.sharePreview);
}

function assetFromStored(asset: ProductDoc["assets"][number]): AssetDraft {
  return {
    ...emptyAsset(asset.type),
    url: asset.url,
    listingUrl: asset.listingUrl ?? "",
    shareUrl: asset.shareUrl ?? "",
    listingPreview: asset.listingUrl ?? "",
    pdpPreview: asset.url,
    sharePreview: asset.shareUrl ?? "",
  };
}

export function ProductForm({
  initial,
  categories,
  tags,
  collections,
  busy,
  onCancel,
  onSave,
}: {
  initial: ProductDoc | null;
  categories: CategoryDoc[];
  tags: TagDoc[];
  collections: CollectionDoc[];
  busy: boolean;
  onCancel: () => void;
  onSave: (product: ProductDoc) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [description, setDescription] = useState(initial?.seo.description ?? "");
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? "draft");
  const [buy, setBuy] = useState(initial?.buy ?? false);
  const [rent, setRent] = useState(initial?.rent ?? true);
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [quantity, setQuantity] = useState(initial?.quantity != null ? String(initial.quantity) : "");
  const [offeredDays, setOfferedDays] = useState(initial?.daysOverride?.join(", ") ?? "");
  const [categoryIds, setCategoryIds] = useState<string[]>(initial?.categoryIds ?? []);
  const [tagIds, setTagIds] = useState<string[]>(initial?.tagIds ?? []);
  const [collectionIds, setCollectionIds] = useState<string[]>(initial?.collectionIds ?? []);
  const [days, setDays] = useState<DayDraft[]>(
    (initial?.dayPrices.length ? initial.dayPrices : defaultDayRows).map((row) => ({
      days: String(row.days),
      price: String(row.price || ""),
      discountedPrice: row.discountedPrice != null ? String(row.discountedPrice) : "",
    })),
  );
  const [productId] = useState(() => initial?.id ?? newCatalogId());
  const [assetState] = useState(() => {
    const rows = initial?.assets.length ? initial.assets.map(assetFromStored) : [emptyAsset()];
    const matched = rows.find((row) => assetMatchesShareUrl(row, initial?.ogImageUrl ?? ""));
    return { rows, shareKey: matched?.key ?? (initial?.ogImageUrl ? "stored" : "") };
  });
  const [assets, setAssets] = useState<AssetDraft[]>(assetState.rows);
  const [shareKey, setShareKey] = useState(assetState.shareKey);
  const [savingMedia, setSavingMedia] = useState(false);
  const [error, setError] = useState("");
  const statusLabelId = useId();
  const formBusy = busy || savingMedia;
  const assetsRef = useRef(assets);
  assetsRef.current = assets;

  useEffect(() => {
    return () => {
      for (const asset of assetsRef.current) {
        revokeAssetPreviews(asset);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function prepareStoredShares() {
      const rows = assetsRef.current;
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        if (!row || row.type !== "photo" || row.shareBlob || row.photoFile || !isHttpsUrl(row.url)) continue;
        try {
          const response = await fetch(row.url);
          if (!response.ok) continue;
          const shareBlob = await sharePhotoFromBlob(await response.blob());
          if (cancelled) return;
          const sharePreview = URL.createObjectURL(shareBlob);
          setAssets((current) => {
            const next = [...current];
            const currentRow = next[index];
            if (!currentRow || currentRow.key !== row.key || currentRow.shareBlob || currentRow.photoFile) {
              URL.revokeObjectURL(sharePreview);
              return current;
            }
            if (currentRow.sharePreview.startsWith("blob:")) revokePreview(currentRow.sharePreview);
            next[index] = { ...currentRow, shareBlob, sharePreview, shareBytes: shareBlob.size };
            return next;
          });
        } catch {
          // Save still generates the share copy if this preview cannot be prepared.
        }
      }
    }
    void prepareStoredShares();
    return () => {
      cancelled = true;
    };
  }, []);

  async function updateSharePreview() {
    setError("");
    const selected = assets.find((asset) => asset.key === shareKey);
    const target = selected?.type === "photo" ? selected : assets.find((asset) => asset.type === "photo" && (asset.photoFile || isHttpsUrl(asset.url)));
    if (!target) {
      setError("Add a photo, then update the share preview.");
      return;
    }
    try {
      let source: Blob;
      if (target.photoFile) source = target.photoFile;
      else {
        const response = await fetch(target.url);
        if (!response.ok) throw new Error("Could not read the product photo.");
        source = await response.blob();
      }
      const shareBlob = await sharePhotoFromBlob(source);
      const sharePreview = URL.createObjectURL(shareBlob);
      setAssets((current) =>
        current.map((asset) => {
          if (asset.key !== target.key) return asset;
          if (asset.sharePreview.startsWith("blob:")) revokePreview(asset.sharePreview);
          return { ...asset, shareBlob, sharePreview, shareBytes: shareBlob.size, shareUrl: "" };
        }),
      );
      setShareKey(target.key);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update the share preview.");
    }
  }

  function onNameChange(value: string) {
    setName(value);
    if (!slugTouched) setPageSlug(slugifyPageSlug(value));
  }

  function toggleId(list: string[], id: string, on: boolean): string[] {
    if (on) return list.includes(id) ? list : [...list, id];
    return list.filter((item) => item !== id);
  }

  async function onPhotoFile(index: number, file: File | undefined) {
    if (!file) return;
    if (!isCatalogImageFile(file)) {
      setError("Choose a JPEG, PNG, WebP, or GIF photo.");
      return;
    }
    setError("");
    try {
      const listingBlob = await listingPhotoFromFile(file);
      const shareBlob = await sharePhotoFromBlob(file);
      const listingPreview = URL.createObjectURL(listingBlob);
      const pdpPreview = URL.createObjectURL(file);
      const sharePreview = URL.createObjectURL(shareBlob);
      setAssets((current) => {
        const next = [...current];
        const row = next[index];
        if (!row) return current;
        revokeAssetPreviews(row);
        next[index] = {
          ...row,
          type: "photo",
          photoFile: file,
          listingBlob,
          shareBlob,
          listingPreview,
          pdpPreview,
          sharePreview,
          shareBytes: shareBlob.size,
          shareUrl: "",
        };
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not prepare that photo.");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const slugCheck = validateProductPageSlug(pageSlug || name);
    if (!slugCheck.ok) {
      setError(slugCheck.error);
      return;
    }
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!buy && !rent) {
      setError("Turn on buy, rent, or both.");
      return;
    }
    const dayPrices: DayPrice[] = [];
    for (const row of days) {
      const dayCount = Number(row.days);
      const price = Number(row.price);
      if (!Number.isFinite(dayCount) || dayCount <= 0) {
        setError("Each day row needs a positive day count.");
        return;
      }
      if (!Number.isFinite(price) || price < 0) {
        setError("Each day row needs a price (INR integer).");
        return;
      }
      const entry: DayPrice = { days: dayCount, price: Math.round(price) };
      if (row.discountedPrice.trim()) {
        const discounted = Number(row.discountedPrice);
        if (!Number.isFinite(discounted) || discounted < 0) {
          setError("Discounted price must be a non-negative number when set.");
          return;
        }
        entry.discountedPrice = Math.round(discounted);
      }
      dayPrices.push(entry);
    }
    if (dayPrices.length === 0) {
      setError("Add at least one day-to-price row.");
      return;
    }
    const quantityValue = quantity.trim() ? Number(quantity) : null;
    if (quantity.trim() && (!Number.isInteger(quantityValue) || (quantityValue ?? 0) < 1)) {
      setError("Quantity must be a whole number of at least 1.");
      return;
    }
    const daysOverride = parseOfferedDays(offeredDays);
    if (daysOverride && daysOverride.length === 0) {
      setError("Days must be positive whole numbers.");
      return;
    }
    if (daysOverride) {
      const priced = new Set(dayPrices.map((row) => row.days));
      if (daysOverride.some((day) => !priced.has(day))) {
        setError("Each offered day needs a matching day-to-price row.");
        return;
      }
    }
    const oversized = assets.find((asset) => asset.type === "photo" && asset.shareBytes != null && asset.shareBytes > SHARE_PHOTO_MAX_BYTES);
    if (oversized) {
      setError("The share JPEG must stay at most 500 KB.");
      return;
    }
    const id = productId;
    if (!isCatalogId(id)) {
      setError("Product id must be letters and digits only.");
      return;
    }
    const photoKeys = assets.flatMap((asset) => {
      if (asset.type !== "photo") return [];
      const preview = asset.listingPreview || asset.pdpPreview;
      if (!preview || !(asset.photoFile || isHttpsUrl(preview))) return [];
      return [asset.key];
    });
    const storedShare = initial?.ogImageUrl ?? "";
    if (!shareChoiceReady(shareKey, photoKeys, storedShare)) {
      setError("Choose which image is the share preview.");
      return;
    }
    setSavingMedia(true);
    let cleanedAssets: ProductDoc["assets"];
    let nextOgImageUrl = "";
    try {
      cleanedAssets = await prepareProductMedia({ productId: id, assets });
      const kept = keptAssetDrafts(assets);
      const chosenIndex = kept.findIndex((row) => row.key === shareKey);
      const chosen = chosenIndex >= 0 ? cleanedAssets[chosenIndex] : undefined;
      if (chosen?.type === "photo") nextOgImageUrl = shareUrlForAsset(chosen);
      else if (shareKey === "stored" && storedShare) nextOgImageUrl = storedShare;
      else if (photoKeys.length > 0 || storedShare) {
        setSavingMedia(false);
        setError("Choose which image is the share preview.");
        return;
      }
    } catch (caught) {
      setSavingMedia(false);
      setError(caught instanceof Error ? caught.message : "Could not prepare product images.");
      return;
    }
    setSavingMedia(false);
    const updatedAt = nowIso();
    const createdAt = initial?.createdAt ?? updatedAt;
    const product: ProductDoc = {
      id,
      name: name.trim(),
      pageSlug: slugCheck.pageSlug,
      status,
      buy,
      rent,
      brand: brand.trim(),
      categoryIds,
      collectionIds,
      tagIds,
      attributes: initial?.attributes ?? [],
      assets: cleanedAssets,
      ogImageUrl: nextOgImageUrl,
      quantity: quantityValue,
      daysOverride,
      dayPrices,
      sortPrice: computeSortPrice(dayPrices),
      seo: {
        description: description.trim(),
        features: initial?.seo.features ?? [],
        whyRent: initial?.seo.whyRent ?? "",
        howToRent: initial?.seo.howToRent ?? "",
      },
      createdAt,
      updatedAt,
      publishedAt: status === "published" ? initial?.publishedAt ?? updatedAt : null,
    };
    onSave(product);
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2 className={styles.formTitle}>{initial ? "Edit product" : "Add product"}</h2>
      <div className={styles.fields}>
        <label className={styles.label}>
          Name
          <input className={styles.input} value={name} onChange={(event) => onNameChange(event.target.value)} required />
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
          <span className={styles.pathPreview}>{storefrontProductUrl(slugifyPageSlug(pageSlug) || "…")}</span>
        </label>
        <label className={`${styles.label} ${styles.fieldsWide}`}>
          Description
          <textarea className={styles.textarea} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <div className={styles.label}>
          <span id={statusLabelId}>Status</span>
          <OptionMenu labelledBy={statusLabelId} value={status} options={statusOptions} onChange={(value) => setStatus(value as ProductStatus)} />
        </div>
        <label className={styles.label}>
          Brand
          <input className={styles.input} value={brand} onChange={(event) => setBrand(event.target.value)} />
        </label>
        <div className={`${styles.label} ${styles.fieldsWide}`}>
          Offer
          <span className={styles.hint}>Buy, rent, or both.</span>
          <div className={styles.checkGrid}>
            <label className={styles.check}>
              <input type="checkbox" checked={buy} onChange={(event) => setBuy(event.target.checked)} />
              Buy
            </label>
            <label className={styles.check}>
              <input type="checkbox" checked={rent} onChange={(event) => setRent(event.target.checked)} />
              Rent
            </label>
          </div>
        </div>
      </div>

      <div className={styles.label}>
        Day to price (INR)
        <span className={styles.hint}>Optional discountedPrice is what the customer pays when set.</span>
        <div className={styles.dayRows}>
          {days.map((row, index) => (
            <div key={index} className={styles.dayRow}>
              <label className={styles.label}>
                Days
                <input
                  className={styles.input}
                  inputMode="numeric"
                  value={row.days}
                  onChange={(event) => {
                    const next = [...days];
                    next[index] = { ...row, days: event.target.value };
                    setDays(next);
                  }}
                />
              </label>
              <label className={styles.label}>
                Price
                <input
                  className={styles.input}
                  inputMode="numeric"
                  value={row.price}
                  onChange={(event) => {
                    const next = [...days];
                    next[index] = { ...row, price: event.target.value };
                    setDays(next);
                  }}
                />
              </label>
              <label className={styles.label}>
                Discounted
                <input
                  className={styles.input}
                  inputMode="numeric"
                  value={row.discountedPrice}
                  onChange={(event) => {
                    const next = [...days];
                    next[index] = { ...row, discountedPrice: event.target.value };
                    setDays(next);
                  }}
                />
              </label>
              <button
                type="button"
                className={styles.ghost}
                aria-label="Remove day row"
                onClick={() => setDays(days.filter((_, i) => i !== index))}
                disabled={days.length <= 1}
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className={styles.ghost}
            onClick={() => setDays([...days, { days: "", price: "", discountedPrice: "" }])}
          >
            Add day option
          </button>
        </div>
      </div>

      <div className={styles.label}>
        Assets
        <span className={styles.hint}>
          Photos store a 400×400 listing file and a full-size PDP file. Video and YouTube keep one HTTPS URL.
        </span>
        <div className={styles.assetRows}>
          {assets.map((asset, index) => (
            <div key={asset.key} className={styles.assetBlock}>
              <div className={styles.assetRow}>
                <label className={styles.label}>
                  Type
                  <select
                    className={styles.input}
                    value={asset.type}
                    onChange={(event) => {
                      const nextType = event.target.value as AssetType;
                      const next = [...assets];
                      const row = next[index];
                      revokeAssetPreviews(row);
                      next[index] = {
                        ...emptyAsset(nextType),
                        key: row.key,
                        url: row.url,
                        listingUrl: nextType === "photo" ? row.listingUrl : "",
                        listingPreview: nextType === "photo" ? row.listingUrl : "",
                        pdpPreview: nextType === "photo" ? row.url : "",
                      };
                      setAssets(next);
                    }}
                  >
                    {assetTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>
                {asset.type === "photo" ? (
                  <label className={styles.label}>
                    Photo file
                    <input
                      className={styles.fileInput}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      disabled={formBusy}
                      onChange={(event) => void onPhotoFile(index, event.target.files?.[0])}
                    />
                  </label>
                ) : (
                  <label className={styles.label}>
                    URL
                    <input
                      className={styles.input}
                      value={asset.url}
                      onChange={(event) => {
                        const next = [...assets];
                        next[index] = { ...asset, url: event.target.value };
                        setAssets(next);
                      }}
                      placeholder="https://…"
                    />
                  </label>
                )}
                <button
                  type="button"
                  className={styles.ghost}
                  aria-label="Remove asset"
                  onClick={() => {
                    const row = assets[index];
                    revokeAssetPreviews(row);
                    setAssets(assets.filter((_, i) => i !== index));
                  }}
                  disabled={assets.length <= 1}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
              {asset.type === "photo" ? (
                <div className={styles.assetPhotoFields}>
                  <label className={styles.label}>
                    Listing URL (400×400)
                    <input
                      className={styles.input}
                      value={asset.listingUrl}
                      onChange={(event) => {
                        const next = [...assets];
                        const value = event.target.value;
                        revokeAssetPreviews(asset);
                        next[index] = {
                          ...asset,
                          listingUrl: value,
                          listingPreview: value,
                          pdpPreview: asset.url,
                          photoFile: null,
                          listingBlob: null,
                          shareBlob: null,
                          sharePreview: "",
                          shareBytes: null,
                          shareUrl: "",
                        };
                        setAssets(next);
                      }}
                      placeholder="https://…"
                    />
                  </label>
                  <label className={styles.label}>
                    Full-size PDP URL
                    <input
                      className={styles.input}
                      value={asset.url}
                      onChange={(event) => {
                        const next = [...assets];
                        const value = event.target.value;
                        revokeAssetPreviews(asset);
                        next[index] = {
                          ...asset,
                          url: value,
                          listingPreview: asset.listingUrl,
                          pdpPreview: value,
                          photoFile: null,
                          listingBlob: null,
                          shareBlob: null,
                          sharePreview: "",
                          shareBytes: null,
                          shareUrl: "",
                        };
                        setAssets(next);
                      }}
                      placeholder="https://…"
                    />
                  </label>
                  <div className={styles.assetPreviews}>
                    {asset.listingPreview && (asset.listingBlob || isHttpsUrl(asset.listingPreview)) ? (
                      <figure className={styles.assetPreview}>
                        <img src={asset.listingPreview} alt="" />
                        <figcaption>Listing</figcaption>
                      </figure>
                    ) : null}
                    {asset.pdpPreview && (asset.photoFile || isHttpsUrl(asset.pdpPreview)) ? (
                      <figure className={styles.assetPreview}>
                        <img src={asset.pdpPreview} alt="" />
                        <figcaption>PDP</figcaption>
                      </figure>
                    ) : null}
                    {asset.sharePreview && (asset.shareBlob || isHttpsUrl(asset.sharePreview)) ? (
                      <figure className={styles.assetPreview}>
                        <img src={asset.sharePreview} alt="" />
                        <figcaption>{asset.shareBytes != null ? `Share ${shareSizeLabel(asset.shareBytes)}` : "Share"}</figcaption>
                      </figure>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
          <button type="button" className={styles.ghost} onClick={() => setAssets([...assets, emptyAsset()])}>
            Add asset
          </button>
        </div>
      </div>

      <ShareImageChoice
        options={[
          ...(shareKey === "stored" && initial?.ogImageUrl
            ? [{ key: "stored", preview: initial.ogImageUrl, label: "Current share image" }]
            : []),
          ...assets.flatMap((asset, index) => {
            if (asset.type !== "photo") return [];
            const preview = asset.sharePreview || asset.listingPreview || asset.pdpPreview;
            if (!preview || !(asset.shareBlob || asset.photoFile || isHttpsUrl(preview))) return [];
            return [{
              key: asset.key,
              preview,
              label: `Photo ${index + 1}`,
              sizeLabel: shareSizeLabel(asset.shareBytes) || undefined,
            }];
          }),
        ]}
        value={shareKey}
        onChange={setShareKey}
        emptyHint="Add a photo, then choose it as the share preview."
        sizeLabel={(() => {
          const chosen = assets.find((asset) => asset.key === shareKey);
          const size = shareSizeLabel(chosen?.shareBytes ?? null);
          return size ? `Share JPEG ${size}. The limit is 500 KB.` : "";
        })()}
        onUpdate={() => void updateSharePreview()}
        updateDisabled={formBusy}
      />

      <div className={styles.fields}>
        <label className={styles.label}>
          Quantity
          <input
            className={styles.input}
            inputMode="numeric"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <label className={styles.label}>
          Days
          <input
            className={styles.input}
            value={offeredDays}
            onChange={(event) => setOfferedDays(event.target.value)}
            placeholder="2, 3, 4, 10"
          />
          <span className={styles.hint}>Leave blank to use the default rental days.</span>
        </label>
      </div>

      <MembershipChecks
        title="Categories"
        items={categories
          .filter((item) => item.status !== "deleted" || categoryIds.includes(item.id))
          .map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
        selected={categoryIds}
        onToggle={(id, on) => setCategoryIds(toggleId(categoryIds, id, on))}
      />
      <MembershipChecks
        title="Tags"
        items={tags
          .filter((item) => item.status !== "deleted" || tagIds.includes(item.id))
          .map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
        selected={tagIds}
        onToggle={(id, on) => setTagIds(toggleId(tagIds, id, on))}
      />
      <MembershipChecks
        title="Collections"
        items={collections
          .filter((item) => item.status !== "deleted" || collectionIds.includes(item.id))
          .map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
        selected={collectionIds}
        onToggle={(id, on) => setCollectionIds(toggleId(collectionIds, id, on))}
      />

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        <button type="button" className={styles.ghost} onClick={onCancel} disabled={formBusy}>
          Cancel
        </button>
        <button type="submit" className={styles.primary} disabled={formBusy}>
          {formBusy ? "Saving…" : "Save product"}
        </button>
      </div>
    </form>
  );
}
