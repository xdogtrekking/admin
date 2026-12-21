"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  catalogAssetMatchesRow,
  isCatalogId,
  isCatalogImageFile,
  isHttpsUrl,
  listingPhotoFromFile,
  keptAssetDrafts,
  newCatalogId,
  prepareCollectionMedia,
  removeCollectionAsset,
  removeCollectionShareImage,
  slugifyPageSlug,
  storefrontCollectionUrl,
  validateTaxonomyPageSlug,
  type AssetType,
  type CollectionDoc,
  type ProductStatus,
} from "@/lib/catalog";
import { descriptionHtmlFromStored } from "@/lib/catalog/descriptionHtml";
import { Icon } from "@/components/Icon";
import { OptionMenu } from "@/components/OptionMenu";
import { DescriptionEditor } from "../products/DescriptionEditor";
import { generateProductDescription, generationSlug } from "../products/generateProductDescription";
import { ConfirmDialog } from "../shared/ConfirmDialog";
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

function assetFromStored(asset: CollectionDoc["assets"][number]): AssetDraft {
  return {
    ...emptyAsset(asset.type),
    url: asset.url,
    listingUrl: asset.listingUrl ?? "",
    listingPreview: asset.listingUrl ?? "",
    pdpPreview: asset.url,
  };
}

export function CollectionForm({
  initial,
  busy,
  onCancel,
  onSave,
}: {
  initial: CollectionDoc | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (collection: CollectionDoc) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? "published");
  const [description, setDescription] = useState(initial?.seo.description ?? "");
  const [collectionId] = useState(() => initial?.id ?? newCatalogId());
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
        revokePreview(asset.listingPreview);
        revokePreview(asset.pdpPreview);
      }
    };
  }, []);

  function onNameChange(value: string) {
    setName(value);
    if (!slugTouched) setPageSlug(slugifyPageSlug(value));
  }

  function dropAssetRow(index: number) {
    const row = assets[index];
    if (!row) return;
    revokePreview(row.listingPreview);
    revokePreview(row.pdpPreview);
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
      const next = await removeCollectionAsset(collectionId, row);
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
    const chosenIsShare = key === "stored" || (row != null && assetMatchesShareUrl(row, savedOgImageUrl));
    if (!chosenIsShare) return;
    if (!initial || !savedOgImageUrl) {
      setShareKey((current) => resolvedShareKey(assets, current === key || current === "stored" ? "" : current, ""));
      return;
    }
    setSavingMedia(true);
    setError("");
    try {
      const next = await removeCollectionShareImage(collectionId);
      setSavedOgImageUrl(next.ogImageUrl);
      setShareKey((current) => resolvedShareKey(assets, current === key || current === "stored" ? "" : current, next.ogImageUrl));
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
      const listingPreview = URL.createObjectURL(listingBlob);
      const pdpPreview = URL.createObjectURL(file);
      setAssets((current) => {
        const next = [...current];
        const row = next[index];
        if (!row) return current;
        revokePreview(row.listingPreview);
        revokePreview(row.pdpPreview);
        next[index] = { ...row, type: "photo", photoFile: file, listingBlob, listingPreview, pdpPreview };
        setShareKey((current) => resolvedShareKey(next, current, savedOgImageUrl));
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not prepare that photo.");
    }
  }

  async function generateDescription() {
    const collectionName = name.trim();
    if (!collectionName) {
      setError("Enter a collection name before generating a description.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      const html = await generateProductDescription({
        name: collectionName,
        description,
        slug: generationSlug(pageSlug, collectionName),
        dayPrices: [],
        categoryNames: [],
        tagNames: [],
        collectionNames: [collectionName],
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
    const id = collectionId;
    if (!isCatalogId(id)) {
      setError("Collection id must be letters and digits only.");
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
    let cleanedAssets: CollectionDoc["assets"];
    let nextOgImageUrl = "";
    try {
      cleanedAssets = await prepareCollectionMedia({ collectionId: id, assets });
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
      setError(caught instanceof Error ? caught.message : "Could not prepare collection images.");
      return;
    }
    setSavingMedia(false);
    onSave({
      id,
      name: name.trim(),
      pageSlug: slugCheck.pageSlug,
      status,
      assets: cleanedAssets,
      ogImageUrl: nextOgImageUrl,
      seo: {
        description: descriptionHtmlFromStored(description),
        features: initial?.seo.features ?? [],
        whyRent: initial?.seo.whyRent ?? "",
        howToRent: initial?.seo.howToRent ?? "",
      },
      updatedAt: nowIso(),
    });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2 className={styles.formTitle}>{initial ? "Edit Collections" : "Add Collections"}</h2>
      <p className={styles.hint}>
        A collection is a merchandising group. Tick it on each product that belongs on the page. Members keep their own prices.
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
          <span className={styles.pathPreview}>{storefrontCollectionUrl(slugifyPageSlug(pageSlug) || "…")}</span>
        </label>
        <div className={styles.label}>
          <span id={statusLabelId}>Status</span>
          <OptionMenu labelledBy={statusLabelId} value={status} options={statusOptions} onChange={(value) => setStatus(value as ProductStatus)} />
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
          {formBusy ? "Saving…" : "Save Collections"}
        </button>
      </div>
      {confirmDelete ? (
        <ConfirmDialog
          title={confirmDelete.kind === "share" ? "Delete this share image?" : "Delete this asset?"}
          body={
            confirmDelete.kind === "share"
              ? "This removes the share image from the collection. A share file stored on this collection is deleted from Storage."
              : "This removes the asset from the collection and deletes its files from Storage."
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
