"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  catalogAssetMatchesRow,
  computeSortPrice,
  productDayPriceDrafts,
  isCatalogId,
  missingOneDayPrice,
  isCatalogImageFile,
  isHttpsUrl,
  listingPhotoFromFile,
  keptAssetDrafts,
  newCatalogId,
  prepareProductMedia,
  removeProductAsset,
  removeProductShareImage,
  sharePhotoFromBlob,
  SHARE_PHOTO_MAX_BYTES,
  slugifyPageSlug,
  storefrontProductUrl,
  validateProductPageSlug,
  type AssetType,
  type BuyPrice,
  type CategoryDoc,
  type CollectionDoc,
  type DayPrice,
  type ProductDoc,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { Icon } from "@/components/Icon";
import { descriptionHtmlFromStored } from "@/lib/catalog/descriptionHtml";
import { OptionMenu } from "@/components/OptionMenu";
import { DescriptionEditor } from "./DescriptionEditor";
import {
  generateProductDescription,
  generationDayPrices,
  generationSlug,
  selectedCatalogNames,
} from "./generateProductDescription";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { MembershipChecks } from "../shared/MembershipChecks";
import {
  ShareImageChoice,
  assetMatchesShareUrl,
  resolvedShareKey,
  shareChoiceReady,
  shareUrlForAsset,
} from "../shared/ShareImageChoice";
import { nowIso, statusOptions } from "../shared/status";
import styles from "../shared/catalog.module.css";
const assetTypes: AssetType[] = ["photo", "videoShort", "videoLong", "youtube"];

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
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState(initial?.seo.description ?? "");
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? "draft");
  const [buy, setBuy] = useState(initial?.buy ?? false);
  const [rent, setRent] = useState(initial?.rent ?? true);
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [categoryIds, setCategoryIds] = useState<string[]>(initial?.categoryIds ?? []);
  const [tagId, setTagId] = useState(initial?.tagId ?? "");
  const [collectionIds, setCollectionIds] = useState<string[]>(initial?.collectionIds ?? []);
  const [days, setDays] = useState<DayDraft[]>(() => productDayPriceDrafts(initial?.dayPrices));
  const [buyPrice, setBuyPrice] = useState(initial?.buyPrice != null ? String(initial.buyPrice.price) : "");
  const [buyDiscountedPrice, setBuyDiscountedPrice] = useState(
    initial?.buyPrice?.discountedPrice != null ? String(initial.buyPrice.discountedPrice) : "",
  );
  const [securityDeposit, setSecurityDeposit] = useState(
    initial?.securityDeposit != null ? String(initial.securityDeposit) : "",
  );
  const [gst, setGst] = useState(initial?.gst != null ? String(initial.gst) : "");
  const [productId] = useState(() => initial?.id ?? newCatalogId());
  const [assetState] = useState(() => {
    const rows = initial?.assets.length ? initial.assets.map(assetFromStored) : [emptyAsset()];
    return { rows, shareKey: resolvedShareKey(rows, "", initial?.ogImageUrl ?? "") };
  });
  const [assets, setAssets] = useState<AssetDraft[]>(assetState.rows);
  const [shareKey, setShareKey] = useState(assetState.shareKey);
  const [savedAssets, setSavedAssets] = useState(initial?.assets ?? []);
  const [savedOgImageUrl, setSavedOgImageUrl] = useState(initial?.ogImageUrl ?? "");
  const [savingMedia, setSavingMedia] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<
    { kind: "asset"; index: number } | { kind: "share"; key: string } | null
  >(null);
  const statusLabelId = useId();
  const descriptionLabelId = useId();
  const descriptionFieldId = useId();
  const formBusy = busy || savingMedia || generating;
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

  function dropAssetRow(index: number) {
    const row = assets[index];
    if (!row) return;
    revokeAssetPreviews(row);
    const next = assets.filter((_, i) => i !== index);
    const rows = next.length > 0 ? next : [emptyAsset()];
    setAssets(rows);
    setShareKey((current) => resolvedShareKey(rows, current === row.key ? "" : current, savedOgImageUrl));
  }

  async function deleteAsset(index: number) {
    const row = assets[index];
    if (!row) return;
    const stored = Boolean(initial) && savedAssets.some((asset) => catalogAssetMatchesRow(asset, row));
    if (!initial || !stored) {
      dropAssetRow(index);
      return;
    }
    setSavingMedia(true);
    setError("");
    try {
      const next = await removeProductAsset(productId, row);
      setSavedAssets(next.assets);
      setSavedOgImageUrl(next.ogImageUrl);
      dropAssetRow(index);
      if (!next.ogImageUrl && shareKey === "stored") {
        setShareKey((current) => resolvedShareKey(assetsRef.current, current === "stored" ? "" : current, ""));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete that asset.");
    } finally {
      setSavingMedia(false);
    }
  }

  async function deleteShareImage(key: string) {
    const row = key === "stored" ? null : assets.find((asset) => asset.key === key) ?? null;
    const storedShare = Boolean(savedOgImageUrl) && (key === "stored" || (row != null && assetMatchesShareUrl(row, savedOgImageUrl)));
    const storedPhotoShare = Boolean(initial && row && savedAssets.some((asset) => catalogAssetMatchesRow(asset, row) && (asset.shareUrl || assetMatchesShareUrl(asset, savedOgImageUrl))));
    if (!initial || (!storedShare && !storedPhotoShare)) {
      if (row?.sharePreview.startsWith("blob:")) revokePreview(row.sharePreview);
      if (row) {
        setAssets((current) =>
          current.map((asset) =>
            asset.key === row.key ? { ...asset, shareBlob: null, sharePreview: "", shareBytes: null, shareUrl: "" } : asset,
          ),
        );
      }
      if (shareKey === key || key === "stored") {
        setShareKey((current) => resolvedShareKey(assetsRef.current, current === key || current === "stored" ? "" : current, savedOgImageUrl));
      }
      return;
    }
    setSavingMedia(true);
    setError("");
    try {
      const next = await removeProductShareImage(productId, row);
      setSavedAssets(next.assets);
      setSavedOgImageUrl(next.ogImageUrl);
      if (row) {
        setAssets((current) =>
          current.map((asset) => {
            if (asset.key !== row.key) return asset;
            if (asset.sharePreview.startsWith("blob:")) revokePreview(asset.sharePreview);
            return { ...asset, shareBlob: null, sharePreview: "", shareBytes: null, shareUrl: "" };
          }),
        );
      }
      if (shareKey === key || shareKey === "stored") {
        setShareKey((current) => resolvedShareKey(assetsRef.current, current === key || current === "stored" ? "" : current, next.ogImageUrl));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete the share image.");
    } finally {
      setSavingMedia(false);
    }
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
        setShareKey((current) => resolvedShareKey(next, current, savedOgImageUrl));
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not prepare that photo.");
    }
  }

  async function generateDescription() {
    const productName = name.trim();
    if (!productName) {
      setError("Enter a product name before generating a description.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const html = await generateProductDescription({
        name: productName,
        description,
        slug: generationSlug(pageSlug, productName),
        dayPrices: generationDayPrices(days),
        categoryNames: selectedCatalogNames(categories, categoryIds),
        tagNames: selectedCatalogNames(tags, tagId ? [tagId] : []),
        collectionNames: selectedCatalogNames(collections, collectionIds),
      });
      setDescription(html);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate a description.");
    } finally {
      setGenerating(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (generating) return;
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
    if (missingOneDayPrice(days)) {
      setError("A 1-day price is required.");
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
    let nextBuyPrice: BuyPrice | null = null;
    if (buyPrice.trim()) {
      const buyAmount = Number(buyPrice);
      if (!Number.isInteger(buyAmount) || buyAmount < 0) {
        setError("Buy price must be a non-negative INR integer.");
        return;
      }
      nextBuyPrice = { price: buyAmount };
      if (buyDiscountedPrice.trim()) {
        const discounted = Number(buyDiscountedPrice);
        if (!Number.isInteger(discounted) || discounted < 0) {
          setError("Buy discounted price must be a non-negative INR integer when set.");
          return;
        }
        if (discounted >= buyAmount) {
          setError("Buy discounted price must be less than the buy price.");
          return;
        }
        nextBuyPrice.discountedPrice = discounted;
      }
    }
    let depositAmount: number | null = null;
    if (securityDeposit.trim()) {
      const parsedDeposit = Number(securityDeposit);
      if (!Number.isFinite(parsedDeposit) || parsedDeposit < 0) {
        setError("Security deposit must be a non-negative number (INR integer).");
        return;
      }
      depositAmount = Math.round(parsedDeposit);
    }
    let gstAmount: number | null = null;
    if (gst.trim()) {
      const parsedGst = Number(gst);
      if (!Number.isInteger(parsedGst) || parsedGst < 0 || parsedGst > 100) {
        setError("GST must be an integer percent from 0 to 100.");
        return;
      }
      gstAmount = parsedGst;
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
    const storedShare = savedOgImageUrl;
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
      tagId,
      attributes: initial?.attributes ?? [],
      assets: cleanedAssets,
      ogImageUrl: nextOgImageUrl,
      dayPrices,
      buyPrice: nextBuyPrice,
      sortPrice: computeSortPrice(dayPrices),
      securityDeposit: depositAmount,
      gst: gstAmount,
      seo: {
        description: descriptionHtmlFromStored(description),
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
        <span className={styles.hint}>The 1-day price is required. Optional discountedPrice is what the customer pays when set.</span>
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
        Buy price (INR)
        <span className={styles.hint}>Optional. DiscountedPrice is what the customer pays when set, and must be less than price.</span>
        <div className={styles.fields}>
          <label className={styles.label}>
            Price
            <input
              className={styles.input}
              inputMode="numeric"
              value={buyPrice}
              onChange={(event) => setBuyPrice(event.target.value)}
            />
          </label>
          <label className={styles.label}>
            Discounted
            <input
              className={styles.input}
              inputMode="numeric"
              value={buyDiscountedPrice}
              onChange={(event) => setBuyDiscountedPrice(event.target.value)}
            />
          </label>
        </div>
      </div>

      <label className={styles.label}>
        Security deposit (INR)
        <input
          className={styles.input}
          inputMode="numeric"
          value={securityDeposit}
          onChange={(event) => setSecurityDeposit(event.target.value)}
        />
      </label>

      <label className={styles.label}>
        GST (%)
        <input
          className={styles.input}
          inputMode="numeric"
          value={gst}
          onChange={(event) => setGst(event.target.value)}
        />
      </label>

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
                  aria-label="Delete asset"
                  onClick={() => setConfirmDelete({ kind: "asset", index })}
                  disabled={formBusy}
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
                        <button
                          type="button"
                          className={styles.assetRemove}
                          aria-label="Delete listing image"
                          disabled={formBusy}
                          onClick={() => setConfirmDelete({ kind: "asset", index })}
                        >
                          <Icon name="close" size={14} />
                        </button>
                      </figure>
                    ) : null}
                    {asset.pdpPreview && (asset.photoFile || isHttpsUrl(asset.pdpPreview)) ? (
                      <figure className={styles.assetPreview}>
                        <img src={asset.pdpPreview} alt="" />
                        <figcaption>PDP</figcaption>
                        <button
                          type="button"
                          className={styles.assetRemove}
                          aria-label="Delete PDP image"
                          disabled={formBusy}
                          onClick={() => setConfirmDelete({ kind: "asset", index })}
                        >
                          <Icon name="close" size={14} />
                        </button>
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
          ...(shareKey === "stored" && savedOgImageUrl
            ? [{ key: "stored", preview: savedOgImageUrl, label: "Current share image" }]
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
        onDelete={(key) => setConfirmDelete({ kind: "share", key })}
        deleteDisabled={formBusy}
      />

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
          .filter((item) => item.status !== "deleted" || item.id === tagId)
          .map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
        selected={tagId ? [tagId] : []}
        onToggle={(id, on) => setTagId(on ? id : "")}
        single
      />
      <MembershipChecks
        title="Collections"
        items={collections
          .filter((item) => item.status !== "deleted" || collectionIds.includes(item.id))
          .map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
        selected={collectionIds}
        onToggle={(id, on) => setCollectionIds(toggleId(collectionIds, id, on))}
      />

      <div className={`${styles.label} ${styles.fieldsWide}`}>
        <span id={descriptionLabelId}>Description</span>
        <DescriptionEditor
          id={descriptionFieldId}
          labelledBy={descriptionLabelId}
          value={description}
          onChange={setDescription}
          readOnly={generating}
          generating={generating}
          generateDisabled={formBusy}
          onGenerate={() => void generateDescription()}
        />
      </div>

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
          {busy || savingMedia ? "Saving…" : "Save product"}
        </button>
      </div>
      {confirmDelete ? (
        <ConfirmDialog
          title={confirmDelete.kind === "share" ? "Delete this share image?" : "Delete this asset?"}
          body={
            confirmDelete.kind === "share"
              ? "This removes the share image from the product and deletes the file from Storage."
              : "This removes the asset from the product and deletes its files from Storage."
          }
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const pending = confirmDelete;
            setConfirmDelete(null);
            if (pending.kind === "share") void deleteShareImage(pending.key);
            else void deleteAsset(pending.index);
          }}
        />
      ) : null}
    </form>
  );
}
