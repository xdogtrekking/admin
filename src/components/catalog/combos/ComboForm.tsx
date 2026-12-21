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
  prepareComboMedia,
  removeComboAsset,
  removeComboShareImage,
  slugifyPageSlug,
  storefrontComboUrl,
  validateTaxonomyPageSlug,
  type AssetType,
  type BuyPrice,
  type CategoryDoc,
  type CollectionDoc,
  type ComboDoc,
  type DayPrice,
  type ProductDoc,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { Icon } from "@/components/Icon";
import { descriptionHtmlFromStored } from "@/lib/catalog/descriptionHtml";
import { OptionMenu } from "@/components/OptionMenu";
import { DescriptionEditor } from "../products/DescriptionEditor";
import {
  generateProductDescription,
  generationDayPrices,
  generationSlug,
  selectedCatalogNames,
} from "../products/generateProductDescription";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { MembershipChecks } from "../shared/MembershipChecks";
import { ShareImageChoice, assetMatchesShareUrl, shareChoiceReady, shareUrlForAsset } from "../shared/ShareImageChoice";
import { nowIso, statusOptions } from "../shared/status";
import styles from "../shared/catalog.module.css";
const assetTypes: AssetType[] = ["photo", "videoShort", "videoLong", "youtube"];

type DayDraft = { days: string; price: string; discountedPrice: string };
type AssetDraft = {
  key: string;
  type: AssetType;
  url: string;
  listingUrl: string;
  photoFile: File | null;
  listingBlob: Blob | null;
  listingPreview: string;
  pdpPreview: string;
};

function emptyAsset(type: AssetType = "photo"): AssetDraft {
  return {
    key: newCatalogId(),
    type,
    url: "",
    listingUrl: "",
    photoFile: null,
    listingBlob: null,
    listingPreview: "",
    pdpPreview: "",
  };
}

function revokePreview(url: string) {
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}

function assetFromStored(asset: ComboDoc["assets"][number]): AssetDraft {
  return {
    ...emptyAsset(asset.type),
    url: asset.url,
    listingUrl: asset.listingUrl ?? "",
    listingPreview: asset.listingUrl ?? "",
    pdpPreview: asset.url,
  };
}

export function ComboForm({
  initial,
  products,
  categories,
  tags,
  collections,
  busy,
  onCancel,
  onSave,
}: {
  initial: ComboDoc | null;
  products: ProductDoc[];
  categories: CategoryDoc[];
  tags: TagDoc[];
  collections: CollectionDoc[];
  busy: boolean;
  onCancel: () => void;
  onSave: (combo: ComboDoc) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? "draft");
  const [buy, setBuy] = useState(initial?.buy ?? false);
  const [rent, setRent] = useState(initial?.rent ?? true);
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [categoryIds, setCategoryIds] = useState<string[]>(initial?.categoryIds ?? []);
  const [collectionIds, setCollectionIds] = useState<string[]>(initial?.collectionIds ?? []);
  const [productIds, setProductIds] = useState<string[]>(initial?.productIds ?? []);
  const [tagId, setTagId] = useState(initial?.tagId ?? "");
  const [description, setDescription] = useState(initial?.seo.description ?? "");
  const [days, setDays] = useState<DayDraft[]>(() => productDayPriceDrafts(initial?.dayPrices));
  const [buyPrice, setBuyPrice] = useState(initial?.buyPrice != null ? String(initial.buyPrice.price) : "");
  const [buyDiscountedPrice, setBuyDiscountedPrice] = useState(
    initial?.buyPrice?.discountedPrice != null ? String(initial.buyPrice.discountedPrice) : "",
  );
  const [securityDeposit, setSecurityDeposit] = useState(
    initial?.securityDeposit != null ? String(initial.securityDeposit) : "",
  );
  const [gst, setGst] = useState(initial?.gst != null ? String(initial.gst) : "");
  const [comboId] = useState(() => initial?.id ?? newCatalogId());
  const [assetState] = useState(() => {
    const rows = initial?.assets.length ? initial.assets.map(assetFromStored) : [emptyAsset()];
    const matched = rows.find((row) => assetMatchesShareUrl(row, initial?.ogImageUrl ?? ""));
    return { rows, shareKey: matched?.key ?? (initial?.ogImageUrl ? "stored" : "") };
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
        revokePreview(asset.listingPreview);
        revokePreview(asset.pdpPreview);
      }
    };
  }, []);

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
    revokePreview(row.listingPreview);
    revokePreview(row.pdpPreview);
    const next = assets.filter((_, i) => i !== index);
    setAssets(next.length > 0 ? next : [emptyAsset()]);
    if (shareKey === row.key) setShareKey("");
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
      const next = await removeComboAsset(comboId, row);
      setSavedAssets(next.assets);
      setSavedOgImageUrl(next.ogImageUrl);
      dropAssetRow(index);
      if (!next.ogImageUrl && shareKey === "stored") setShareKey("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete that asset.");
    } finally {
      setSavingMedia(false);
    }
  }

  async function deleteShareImage(key: string) {
    const row = key === "stored" ? null : assets.find((asset) => asset.key === key) ?? null;
    const chosenIsShare = key === "stored" || (row != null && assetMatchesShareUrl(row, savedOgImageUrl));
    if (!chosenIsShare) return;
    if (!initial || !savedOgImageUrl) {
      setShareKey("");
      return;
    }
    setSavingMedia(true);
    setError("");
    try {
      const next = await removeComboShareImage(comboId);
      setSavedOgImageUrl(next.ogImageUrl);
      setShareKey("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete the share image.");
    } finally {
      setSavingMedia(false);
    }
  }

  function toggleProduct(id: string, on: boolean) {
    if (on && productIds.length >= 3 && !productIds.includes(id)) {
      setError("A combo holds 2 or 3 products.");
      return;
    }
    setError("");
    setProductIds(toggleId(productIds, id, on));
  }

  async function generateDescription() {
    const comboName = name.trim();
    if (!comboName) {
      setError("Enter a combo name before generating a description.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const html = await generateProductDescription({
        name: comboName,
        description,
        slug: generationSlug(pageSlug, comboName),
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

  async function onPhotoFile(index: number, file: File | undefined) {
    if (!file) return;
    if (!isCatalogImageFile(file)) {
      setError("Choose a JPEG, PNG, WebP, or GIF photo.");
      return;
    }
    setError("");
    try {
      const listingBlob = await listingPhotoFromFile(file);
      const listingPreview = URL.createObjectURL(listingBlob);
      const pdpPreview = URL.createObjectURL(file);
      setAssets((current) => {
        const next = [...current];
        const row = next[index];
        if (!row) return current;
        revokePreview(row.listingPreview);
        revokePreview(row.pdpPreview);
        next[index] = { ...row, type: "photo", photoFile: file, listingBlob, listingPreview, pdpPreview };
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not prepare that photo.");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const slugCheck = validateTaxonomyPageSlug(pageSlug || name);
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
    if (productIds.length < 2 || productIds.length > 3) {
      setError("Pick 2 or 3 products. Checkout uses this combo’s day prices, not the sum of those products.");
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
    const id = comboId;
    if (!isCatalogId(id)) {
      setError("Combo id must be letters and digits only.");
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
    let cleanedAssets: ComboDoc["assets"];
    let nextOgImageUrl = "";
    try {
      cleanedAssets = await prepareComboMedia({ comboId: id, assets });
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
      setError(caught instanceof Error ? caught.message : "Could not prepare combo images.");
      return;
    }
    setSavingMedia(false);
    const updatedAt = nowIso();
    const createdAt = initial?.createdAt ?? updatedAt;
    const combo: ComboDoc = {
      id,
      name: name.trim(),
      pageSlug: slugCheck.pageSlug,
      status,
      buy,
      rent,
      brand: brand.trim(),
      categoryIds,
      collectionIds,
      productIds,
      tagId,
      attributes: initial?.attributes ?? [],
      assets: cleanedAssets,
      ogImageUrl: nextOgImageUrl,
      seo: {
        description: descriptionHtmlFromStored(description),
        features: initial?.seo.features ?? [],
        whyRent: initial?.seo.whyRent ?? "",
        howToRent: initial?.seo.howToRent ?? "",
      },
      dayPrices,
      buyPrice: nextBuyPrice,
      sortPrice: computeSortPrice(dayPrices),
      securityDeposit: depositAmount,
      gst: gstAmount,
      createdAt,
      updatedAt,
      publishedAt: status === "published" ? initial?.publishedAt ?? updatedAt : null,
    };
    onSave(combo);
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2 className={styles.formTitle}>{initial ? "Edit combo" : "Add combo"}</h2>
      <p className={styles.hint}>
        A combo is 2 or 3 products with its own day prices. Checkout uses this pack price, not the sum of the member products.
      </p>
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
          <span className={styles.pathPreview}>{storefrontComboUrl(slugifyPageSlug(pageSlug) || "…")}</span>
        </label>
        <div className={styles.label}>
          <span id={statusLabelId}>Status</span>
          <OptionMenu
            labelledBy={statusLabelId}
            value={status}
            options={statusOptions}
            onChange={(value) => setStatus(value as ProductStatus)}
          />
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
        Products (2 or 3)
        <span className={styles.hint}>Display only. Pricing never sums these products.</span>
        <MembershipChecks
          items={products
            .filter((item) => item.status !== "deleted" || productIds.includes(item.id))
            .map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
          selected={productIds}
          onToggle={toggleProduct}
          emptyHint="Create products first."
        />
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
                      revokePreview(row.listingPreview);
                      revokePreview(row.pdpPreview);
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
                        if (asset.listingBlob) revokePreview(asset.listingPreview);
                        if (asset.photoFile) revokePreview(asset.pdpPreview);
                        next[index] = {
                          ...asset,
                          listingUrl: value,
                          listingPreview: value,
                          pdpPreview: asset.url,
                          photoFile: null,
                          listingBlob: null,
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
                        if (asset.listingBlob) revokePreview(asset.listingPreview);
                        if (asset.photoFile) revokePreview(asset.pdpPreview);
                        next[index] = {
                          ...asset,
                          url: value,
                          listingPreview: asset.listingUrl,
                          pdpPreview: value,
                          photoFile: null,
                          listingBlob: null,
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
                          className={styles.ghost}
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
                          className={styles.ghost}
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
            const preview = asset.listingPreview || asset.pdpPreview;
            if (!preview || !(asset.photoFile || isHttpsUrl(preview))) return [];
            return [{ key: asset.key, preview, label: `Photo ${index + 1}` }];
          }),
        ]}
        value={shareKey}
        onChange={setShareKey}
        emptyHint="Add a photo, then choose it as the share preview."
        onDelete={(key) => setConfirmDelete({ kind: "share", key })}
        canDelete={(key) => {
          if (!savedOgImageUrl) return false;
          if (key === "stored") return shareKey === "stored";
          const row = assets.find((asset) => asset.key === key);
          return Boolean(row && assetMatchesShareUrl(row, savedOgImageUrl));
        }}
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
          {formBusy ? "Saving…" : "Save combo"}
        </button>
      </div>
      {confirmDelete ? (
        <ConfirmDialog
          title={confirmDelete.kind === "share" ? "Delete this share image?" : "Delete this asset?"}
          body={
            confirmDelete.kind === "share"
              ? "This removes the share image from the combo. A share file stored on this combo is deleted from Storage."
              : "This removes the asset from the combo and deletes its files from Storage."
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
