"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { deleteCategoryWithCascade, deleteCollectionWithCascade } from "@/lib/catalog/cascade";
import {
  CATEGORY_ICON_IDS,
  DEFAULT_CATEGORY_ICON,
  DEFAULT_TAG_BACKGROUND_COLOR,
  DEFAULT_TAG_TEXT_COLOR,
  categoryIcon,
  isCategoryIconId,
  tagBackgroundColor,
  tagTextColor,
  type CategoryIconId,
} from "@/lib/catalog/defaults";
import { normalizeCategoryIcon, normalizeHexColor } from "@/lib/catalog/hex";
import { isCatalogId, newCatalogId } from "@/lib/catalog/ids";
import { isCatalogImageFile, isHttpsUrl, listingPhotoFromFile } from "@/lib/catalog/images";
import { prepareProductMedia } from "@/lib/catalog/prepareProductMedia";
import { categoryFromData, collectionFromData, productFromData, tagFromData } from "@/lib/catalog/parse";
import { slugifyPageSlug, validateProductPageSlug, validateTaxonomyPageSlug } from "@/lib/catalog/pageSlug";
import { computeSortPrice } from "@/lib/catalog/pricing";
import type {
  AssetType,
  CategoryDoc,
  DayPrice,
  CollectionDoc,
  ProductDoc,
  ProductStatus,
  PublishStatus,
  TagDoc,
} from "@/lib/catalog/types";
import {
  storefrontCategoryUrl,
  storefrontCollectionUrl,
  storefrontProductUrl,
  storefrontTagUrl,
} from "@/lib/catalog/urls";
import { getFirebaseFirestore } from "@/lib/firebase";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { OptionMenu } from "./OptionMenu";
import { Shimmer } from "./Shimmer";
import { useStaffGate } from "./StaffShell";
import styles from "./CatalogDesk.module.css";

type DeskTab = "products" | "categories" | "tags" | "collections";

const tabs: { id: DeskTab; label: string; icon: IconName }[] = [
  { id: "products", label: "Products", icon: "shop" },
  { id: "categories", label: "Categories", icon: "grid" },
  { id: "tags", label: "Tags", icon: "tag" },
  { id: "collections", label: "Collections", icon: "document" },
];

const statusOptions = ["draft", "published"] as const;
const productStatusOptions = ["draft", "published", "deleted"] as const;
const assetTypes: AssetType[] = ["photo", "videoShort", "videoLong", "youtube"];

const defaultDayRows: DayPrice[] = [
  { days: 2, price: 0 },
  { days: 3, price: 0 },
  { days: 4, price: 0 },
  { days: 10, price: 0 },
];

function readError(error: unknown): "denied" | "other" {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  return code.includes("permission-denied") ? "denied" : "other";
}

function nowIso(): string {
  return new Date().toISOString();
}

function categoryIconLabel(id: CategoryIconId): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

export function CatalogDesk() {
  const gate = useStaffGate();
  const [tab, setTab] = useState<DeskTab>("products");

  if (gate === "pending") {
    return (
      <div className={styles.shell} aria-busy="true">
        <div className={styles.tabs}>
          <Shimmer width="100%" />
        </div>
        <div className={styles.main}>
          <Shimmer width="100%" />
          <Shimmer width="100%" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <div className={styles.tabs} role="tablist" aria-label="Catalogue">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            <Icon name={item.icon} size={18} />
            {item.label}
          </button>
        ))}
      </div>
      <div className={styles.main}>
        {tab === "products" ? <ProductsPanel /> : null}
        {tab === "categories" ? <CategoriesPanel /> : null}
        {tab === "tags" ? <TagsPanel /> : null}
        {tab === "collections" ? <CollectionsPanel /> : null}
      </div>
    </div>
  );
}

function ProductsPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [categories, setCategories] = useState<CategoryDoc[]>([]);
  const [tags, setTags] = useState<TagDoc[]>([]);
  const [collections, setCollections] = useState<CollectionDoc[]>([]);
  const [editing, setEditing] = useState<ProductDoc | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const db = getFirebaseFirestore();
      const [productSnap, categorySnap, tagSnap, collectionSnap] = await Promise.all([
        getDocs(query(collection(db, "products"), orderBy("updatedAt", "desc"))),
        getDocs(query(collection(db, "categories"), orderBy("name", "asc"))),
        getDocs(query(collection(db, "tags"), orderBy("name", "asc"))),
        getDocs(query(collection(db, "collections"), orderBy("name", "asc"))),
      ]);
      setProducts(productSnap.docs.map((row) => productFromData(row.id, row.data() as Record<string, unknown>)));
      setCategories(categorySnap.docs.map((row) => categoryFromData(row.id, row.data() as Record<string, unknown>)));
      setTags(tagSnap.docs.map((row) => tagFromData(row.id, row.data() as Record<string, unknown>)));
      setCollections(collectionSnap.docs.map((row) => collectionFromData(row.id, row.data() as Record<string, unknown>)));
      setMessage(productSnap.empty ? "No products yet." : "");
      setStatus("ready");
    } catch (error) {
      if (readError(error) === "denied") {
        setStatus("denied");
        setMessage("This phone cannot read the catalogue yet.");
      } else {
        setStatus("error");
        setMessage("Could not load products.");
      }
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function saveProduct(payload: ProductDoc, isNew: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const { publishedAt, ...rest } = payload;
      const body: Record<string, unknown> = { ...rest };
      if (publishedAt) body.publishedAt = publishedAt;
      else if (!isNew) body.publishedAt = null;
      // Drop legacy mode/sku/aliases/cardImageUrl from older product docs.
      if (!isNew) {
        body.mode = deleteField();
        body.sku = deleteField();
        body.aliases = deleteField();
        body.cardImageUrl = deleteField();
      }
      await setDoc(doc(getFirebaseFirestore(), "products", payload.id), body, { merge: !isNew });
      setCreating(false);
      setEditing(null);
      await reload();
    } catch (error) {
      setMessage(
        readError(error) === "denied"
          ? "Staff write to products is denied by Firestore rules. Rules need an isStaff() write allow on products."
          : "Could not save this product.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function setProductStatus(product: ProductDoc, next: ProductStatus) {
    setBusy(true);
    try {
      const updatedAt = nowIso();
      const patch: Record<string, unknown> = { status: next, updatedAt };
      if (next === "published") patch.publishedAt = updatedAt;
      await updateDoc(doc(getFirebaseFirestore(), "products", product.id), patch);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot update product status yet." : "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  if (creating || editing) {
    return (
      <ProductForm
        initial={editing}
        categories={categories}
        tags={tags}
        collections={collections}
        busy={busy}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={(docPayload) => void saveProduct(docPayload, !editing)}
      />
    );
  }

  return (
    <div className={styles.desk}>
      <div className={styles.toolbar}>
        <p className={styles.note}>All products — draft, published, and deleted.</p>
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add product
        </button>
      </div>
      {status === "loading" ? (
        <div aria-busy="true">
          <Shimmer width="100%" />
          <Shimmer width="100%" />
        </div>
      ) : null}
      {message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && products.length > 0 ? (
        <div className={styles.table}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Page slug</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {products.map((product) => (
              <li key={product.id}>
                <div className={styles.row}>
                  <span className={styles.rowName}>{product.name || "Untitled"}</span>
                  <span className={styles.meta}>{storefrontProductUrl(product.pageSlug)}</span>
                  <span className={styles.meta}>{product.status}</span>
                  <div className={styles.rowActions}>
                    <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(product)}>
                      Edit
                    </button>
                    {product.status === "deleted" ? null : (
                      <button
                        type="button"
                        className={styles.ghost}
                        disabled={busy}
                        onClick={() => void setProductStatus(product, product.status === "published" ? "draft" : "published")}
                      >
                        {product.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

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

function assetFromStored(asset: ProductDoc["assets"][number]): AssetDraft {
  return {
    ...emptyAsset(asset.type),
    url: asset.url,
    listingUrl: asset.listingUrl ?? "",
    listingPreview: asset.listingUrl ?? "",
    pdpPreview: asset.url,
  };
}

function ProductForm({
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
  const [sell, setSell] = useState(initial?.sell ?? true);
  const [brand, setBrand] = useState(initial?.brand ?? "");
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
  const [assets, setAssets] = useState<AssetDraft[]>(
    initial?.assets.length ? initial.assets.map(assetFromStored) : [emptyAsset()],
  );
  const [ogImageUrl, setOgImageUrl] = useState(initial?.ogImageUrl ?? "");
  const [ogFile, setOgFile] = useState<File | null>(null);
  const [ogPreview, setOgPreview] = useState(initial?.ogImageUrl ?? "");
  const [savingMedia, setSavingMedia] = useState(false);
  const [error, setError] = useState("");
  const statusLabelId = useId();
  const formBusy = busy || savingMedia;
  const assetsRef = useRef(assets);
  const ogPreviewRef = useRef(ogPreview);
  assetsRef.current = assets;
  ogPreviewRef.current = ogPreview;

  useEffect(() => {
    return () => {
      for (const asset of assetsRef.current) {
        revokePreview(asset.listingPreview);
        revokePreview(asset.pdpPreview);
      }
      revokePreview(ogPreviewRef.current);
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

  function onOgFile(file: File | undefined) {
    if (!file) return;
    if (!isCatalogImageFile(file)) {
      setError("Choose a JPEG, PNG, WebP, or GIF Open Graph image.");
      return;
    }
    setError("");
    const preview = URL.createObjectURL(file);
    revokePreview(ogPreview);
    setOgFile(file);
    setOgPreview(preview);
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
    if (!buy && !sell) {
      setError("Turn on buy, sell, or both.");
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
    const id = productId;
    if (!isCatalogId(id)) {
      setError("Product id must be letters and digits only.");
      return;
    }
    setSavingMedia(true);
    let cleanedAssets: ProductDoc["assets"];
    let nextOgImageUrl: string;
    try {
      const prepared = await prepareProductMedia({
        productId: id,
        assets,
        ogImageUrl,
        ogFile,
      });
      cleanedAssets = prepared.assets;
      nextOgImageUrl = prepared.ogImageUrl;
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
      sell,
      brand: brand.trim(),
      categoryIds,
      collectionIds,
      tagIds,
      attributes: initial?.attributes ?? [],
      assets: cleanedAssets,
      ogImageUrl: nextOgImageUrl,
      daysOverride: null,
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
          <OptionMenu labelledBy={statusLabelId} value={status} options={productStatusOptions} onChange={(value) => setStatus(value as ProductStatus)} />
        </div>
        <label className={styles.label}>
          Brand
          <input className={styles.input} value={brand} onChange={(event) => setBrand(event.target.value)} />
        </label>
        <div className={`${styles.label} ${styles.fieldsWide}`}>
          Offer
          <span className={styles.hint}>Buy, sell, or both.</span>
          <div className={styles.checkGrid}>
            <label className={styles.check}>
              <input type="checkbox" checked={buy} onChange={(event) => setBuy(event.target.checked)} />
              Buy
            </label>
            <label className={styles.check}>
              <input type="checkbox" checked={sell} onChange={(event) => setSell(event.target.checked)} />
              Sell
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
                  aria-label="Remove asset"
                  onClick={() => {
                    const row = assets[index];
                    revokePreview(row.listingPreview);
                    revokePreview(row.pdpPreview);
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
                      </figure>
                    ) : null}
                    {asset.pdpPreview && (asset.photoFile || isHttpsUrl(asset.pdpPreview)) ? (
                      <figure className={styles.assetPreview}>
                        <img src={asset.pdpPreview} alt="" />
                        <figcaption>PDP</figcaption>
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

      <div className={styles.label}>
        Open Graph preview
        <span className={styles.hint}>Required on every product, including draft and deleted. Stored as ogImageUrl. No pixel size is set.</span>
        <div className={styles.assetBlock}>
          <label className={styles.label}>
            Open Graph file
            <input
              className={styles.fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={formBusy}
              onChange={(event) => onOgFile(event.target.files?.[0])}
            />
          </label>
          <label className={styles.label}>
            ogImageUrl
            <input
              className={styles.input}
              value={ogImageUrl}
              onChange={(event) => {
                const value = event.target.value;
                setOgImageUrl(value);
                if (ogFile) revokePreview(ogPreview);
                setOgFile(null);
                setOgPreview(value);
              }}
              placeholder="https://…"
            />
          </label>
          {ogPreview && (ogFile || isHttpsUrl(ogPreview)) ? (
            <div className={styles.assetPreviews}>
              <figure className={styles.assetPreview}>
                <img src={ogPreview} alt="" />
                <figcaption>Open Graph</figcaption>
              </figure>
            </div>
          ) : null}
        </div>
      </div>

      <MembershipChecks
        title="Categories"
        items={categories.map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
        selected={categoryIds}
        onToggle={(id, on) => setCategoryIds(toggleId(categoryIds, id, on))}
      />
      <MembershipChecks
        title="Tags"
        items={tags.map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
        selected={tagIds}
        onToggle={(id, on) => setTagIds(toggleId(tagIds, id, on))}
      />
      <MembershipChecks
        title="Collections"
        items={collections.map((item) => ({ id: item.id, label: item.name || item.pageSlug }))}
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

function MembershipChecks({
  title,
  items,
  selected,
  onToggle,
}: {
  title: string;
  items: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string, on: boolean) => void;
}) {
  return (
    <div className={styles.label}>
      {title}
      {items.length === 0 ? <span className={styles.hint}>Create taxonomy items first.</span> : null}
      <div className={styles.checkGrid}>
        {items.map((item) => (
          <label key={item.id} className={styles.check}>
            <input
              type="checkbox"
              checked={selected.includes(item.id)}
              onChange={(event) => onToggle(item.id, event.target.checked)}
            />
            {item.label}
          </label>
        ))}
      </div>
    </div>
  );
}

function CategoriesPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<CategoryDoc[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CategoryDoc | null>(null);
  const [linking, setLinking] = useState<CategoryDoc | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CategoryDoc | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const db = getFirebaseFirestore();
      const [categorySnap, productSnap] = await Promise.all([
        getDocs(query(collection(db, "categories"), orderBy("name", "asc"))),
        getDocs(query(collection(db, "products"), orderBy("name", "asc"))),
      ]);
      setRows(categorySnap.docs.map((row) => categoryFromData(row.id, row.data() as Record<string, unknown>)));
      setProducts(productSnap.docs.map((row) => productFromData(row.id, row.data() as Record<string, unknown>)));
      setMessage(categorySnap.empty ? "No categories yet." : "");
      setStatus("ready");
    } catch (error) {
      setStatus(readError(error) === "denied" ? "denied" : "error");
      setMessage(readError(error) === "denied" ? "This phone cannot read categories." : "Could not load categories.");
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function saveCategory(draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: PublishStatus;
    icon: string | null;
  }) {
    setBusy(true);
    setMessage("");
    try {
      const id = draft.id ?? newCatalogId();
      const updatedAt = nowIso();
      const body: Record<string, unknown> = {
        id,
        name: draft.name,
        pageSlug: draft.pageSlug,
        status: draft.status,
        searchExportUpdatedAt: null,
        updatedAt,
      };
      if (draft.icon) body.icon = draft.icon;
      else if (draft.id) body.icon = deleteField();
      // Clear legacy hierarchy / sortOrder / searchExportPath (XDO-39–41).
      if (draft.id) {
        body.path = deleteField();
        body.parentId = deleteField();
        body.sortOrder = deleteField();
        body.searchExportPath = deleteField();
      }
      await setDoc(doc(getFirebaseFirestore(), "categories", id), body, { merge: Boolean(draft.id) });
      setCreating(false);
      setEditing(null);
      await reload();
    } catch (error) {
      setMessage(
        readError(error) === "denied"
          ? "Staff write to categories is denied by Firestore rules."
          : "Could not save this category.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    setBusy(true);
    try {
      await deleteCategoryWithCascade(getFirebaseFirestore(), target.id);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot delete categories yet." : "Could not delete category.");
    } finally {
      setBusy(false);
    }
  }

  async function setProductLink(productId: string, categoryId: string, on: boolean) {
    setBusy(true);
    try {
      await updateDoc(doc(getFirebaseFirestore(), "products", productId), {
        categoryIds: on ? arrayUnion(categoryId) : arrayRemove(categoryId),
        updatedAt: nowIso(),
      });
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot link products yet." : "Could not update product categories.");
    } finally {
      setBusy(false);
    }
  }

  if (creating || editing) {
    return (
      <CategoryForm
        initial={editing}
        busy={busy}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={(draft) => void saveCategory(draft)}
      />
    );
  }

  if (linking) {
    return (
      <div className={styles.form}>
        <h2 className={styles.formTitle}>Link products — {linking.name}</h2>
        <p className={styles.hint}>Add or remove this category id on product categoryIds.</p>
        <div className={styles.checkGrid}>
          {products.map((product) => (
            <label key={product.id} className={styles.check}>
              <input
                type="checkbox"
                checked={product.categoryIds.includes(linking.id)}
                disabled={busy}
                onChange={(event) => void setProductLink(product.id, linking.id, event.target.checked)}
              />
              {product.name || product.pageSlug}
            </label>
          ))}
        </div>
        {products.length === 0 ? <p className={styles.note}>No products to link.</p> : null}
        {message ? <p className={styles.error}>{message}</p> : null}
        <div className={styles.formActions}>
          <button type="button" className={styles.ghost} onClick={() => setLinking(null)}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.desk}>
      <div className={styles.toolbar}>
        <p className={styles.note}>
          Default icon in code: <code>{DEFAULT_CATEGORY_ICON}</code>
        </p>
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add category
        </button>
      </div>
      {status === "loading" ? <Shimmer width="100%" /> : null}
      {message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 ? (
        <div className={styles.table}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Icon</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {rows.map((row) => {
              const iconValue = categoryIcon(row.icon);
              return (
                <li key={row.id}>
                  <div className={styles.row}>
                    <span className={styles.rowName}>{row.name}</span>
                    <span className={styles.meta}>{storefrontCategoryUrl(row.pageSlug)}</span>
                    <span
                      className={styles.iconSwatch}
                      title={row.icon && isCategoryIconId(row.icon) ? `Icon: ${row.icon}` : `Default: ${DEFAULT_CATEGORY_ICON}`}
                    >
                      <Icon name={iconValue} size={16} />
                    </span>
                    <div className={styles.rowActions}>
                      <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(row)}>
                        Edit
                      </button>
                      <button type="button" className={styles.ghost} disabled={busy} onClick={() => setLinking(row)}>
                        Link products
                      </button>
                      <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(row)}>
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete ${confirmDelete.name}?`}
          body="This removes the category id from every product’s categoryIds. Products stay."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void confirmRemove()}
        />
      ) : null}
    </div>
  );
}

function CategoryForm({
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
    status: PublishStatus;
    icon: string | null;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<PublishStatus>(initial?.status ?? "published");
  const [icon, setIcon] = useState<CategoryIconId>(categoryIcon(initial?.icon));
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
          <div className={styles.iconPicker} role="radiogroup" aria-label="Category icon">
            {CATEGORY_ICON_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                className={styles.iconChoice}
                aria-checked={icon === id}
                aria-label={categoryIconLabel(id)}
                onClick={() => setIcon(id)}
              >
                <Icon name={id} size={16} />
              </button>
            ))}
          </div>
          <span className={styles.hint}>Default is {DEFAULT_CATEGORY_ICON} when none is stored.</span>
        </div>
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
          {busy ? "Saving…" : "Save category"}
        </button>
      </div>
    </form>
  );
}

function TagsPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<TagDoc[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<TagDoc | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TagDoc | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const snap = await getDocs(query(collection(getFirebaseFirestore(), "tags"), orderBy("name", "asc")));
      setRows(snap.docs.map((row) => tagFromData(row.id, row.data() as Record<string, unknown>)));
      setMessage(snap.empty ? "No tags yet." : "");
      setStatus("ready");
    } catch (error) {
      setStatus(readError(error) === "denied" ? "denied" : "error");
      setMessage(readError(error) === "denied" ? "This phone cannot read tags." : "Could not load tags.");
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function saveTag(draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: PublishStatus;
    backgroundColor: string | null;
    textColor: string | null;
  }) {
    setBusy(true);
    setMessage("");
    try {
      const id = draft.id ?? newCatalogId();
      const body: Record<string, unknown> = {
        id,
        name: draft.name,
        pageSlug: draft.pageSlug,
        status: draft.status,
        updatedAt: nowIso(),
      };
      if (draft.backgroundColor) body.backgroundColor = draft.backgroundColor;
      else if (draft.id) body.backgroundColor = deleteField();
      if (draft.textColor) body.textColor = draft.textColor;
      else if (draft.id) body.textColor = deleteField();
      await setDoc(doc(getFirebaseFirestore(), "tags", id), body, { merge: Boolean(draft.id) });
      setCreating(false);
      setEditing(null);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff write to tags is denied by Firestore rules." : "Could not save this tag.");
    } finally {
      setBusy(false);
    }
  }

  async function removeTag() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    setBusy(true);
    try {
      await deleteDoc(doc(getFirebaseFirestore(), "tags", target.id));
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot delete tags yet." : "Could not delete tag.");
    } finally {
      setBusy(false);
    }
  }

  if (creating || editing) {
    return (
      <TagForm
        initial={editing}
        busy={busy}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={(draft) => void saveTag(draft)}
      />
    );
  }

  return (
    <div className={styles.desk}>
      <div className={styles.toolbar}>
        <p className={styles.note}>
          Defaults in code: bg {DEFAULT_TAG_BACKGROUND_COLOR}, text {DEFAULT_TAG_TEXT_COLOR}
        </p>
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add tag
        </button>
      </div>
      {status === "loading" ? <Shimmer width="100%" /> : null}
      {message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 ? (
        <div className={styles.table}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Colours</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {rows.map((row) => (
              <li key={row.id}>
                <div className={styles.row}>
                  <span className={styles.rowName}>{row.name}</span>
                  <span className={styles.meta}>{storefrontTagUrl(row.pageSlug)}</span>
                  <span
                    className={styles.chip}
                    style={{
                      background: tagBackgroundColor(row.backgroundColor),
                      color: tagTextColor(row.textColor),
                    }}
                  >
                    {row.name || "tag"}
                  </span>
                  <div className={styles.rowActions}>
                    <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(row)}>
                      Edit
                    </button>
                    <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(row)}>
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete ${confirmDelete.name}?`}
          body="Tag delete does not cascade off products yet (undecided in docs)."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void removeTag()}
        />
      ) : null}
    </div>
  );
}

function TagForm({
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
    status: PublishStatus;
    backgroundColor: string | null;
    textColor: string | null;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [pageSlug, setPageSlug] = useState(initial?.pageSlug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [status, setStatus] = useState<PublishStatus>(initial?.status ?? "published");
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
          <OptionMenu labelledBy={statusLabelId} value={status} options={statusOptions} onChange={(value) => setStatus(value as PublishStatus)} />
        </div>
      </div>
      <span
        className={styles.chip}
        style={{
          background: tagBackgroundColor(backgroundColor || null),
          color: tagTextColor(textColor || null),
        }}
      >
        Preview
      </span>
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

function CollectionsPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<CollectionDoc[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CollectionDoc | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CollectionDoc | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const snap = await getDocs(query(collection(getFirebaseFirestore(), "collections"), orderBy("name", "asc")));
      setRows(snap.docs.map((row) => collectionFromData(row.id, row.data() as Record<string, unknown>)));
      setMessage(snap.empty ? "No Collections yet." : "");
      setStatus("ready");
    } catch (error) {
      setStatus(readError(error) === "denied" ? "denied" : "error");
      setMessage(readError(error) === "denied" ? "This phone cannot read Collections." : "Could not load Collections.");
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function saveCollection(draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: PublishStatus;
    discountType: "percent" | "fixed";
    discountValue: number;
  }) {
    setBusy(true);
    setMessage("");
    try {
      const id = draft.id ?? newCatalogId();
      const body: Record<string, unknown> = {
        id,
        name: draft.name,
        pageSlug: draft.pageSlug,
        status: draft.status,
        discount: { type: draft.discountType, value: draft.discountValue },
        updatedAt: nowIso(),
      };
      if (draft.id) body.description = deleteField();
      await setDoc(doc(getFirebaseFirestore(), "collections", id), body, { merge: Boolean(draft.id) });
      setCreating(false);
      setEditing(null);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff write to Collections is denied by Firestore rules." : "Could not save Collections.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCollection() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    setBusy(true);
    try {
      await deleteCollectionWithCascade(getFirebaseFirestore(), target.id);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot delete Collections yet." : "Could not delete Collections.");
    } finally {
      setBusy(false);
    }
  }

  if (creating || editing) {
    return (
      <CollectionForm
        initial={editing}
        busy={busy}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={(draft) => void saveCollection(draft)}
      />
    );
  }

  return (
    <div className={styles.desk}>
      <div className={styles.toolbar}>
        <p className={styles.note}>Themed product groupings under /products/collections/…</p>
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add Collections
        </button>
      </div>
      {status === "loading" ? <Shimmer width="100%" /> : null}
      {message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 ? (
        <div className={styles.table}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Discount</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {rows.map((row) => (
              <li key={row.id}>
                <div className={styles.row}>
                  <span className={styles.rowName}>{row.name}</span>
                  <span className={styles.meta}>{storefrontCollectionUrl(row.pageSlug)}</span>
                  <span className={styles.meta}>
                    {row.discount.type === "percent" ? `${row.discount.value}%` : `₹${row.discount.value}`}
                  </span>
                  <div className={styles.rowActions}>
                    <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(row)}>
                      Edit
                    </button>
                    <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(row)}>
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete ${confirmDelete.name}?`}
          body="This removes the Collections id from every product’s collectionIds. Products stay."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void removeCollection()}
        />
      ) : null}
    </div>
  );
}

function CollectionForm({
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

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  function trap(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button");
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className={styles.confirmScrim}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        className={styles.confirm}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={trap}
      >
        <h2 id={titleId} className={styles.confirmTitle}>
          {title}
        </h2>
        <p id={bodyId} className={styles.confirmBody}>
          {body}
        </p>
        <div className={styles.confirmActions}>
          <button ref={cancelRef} type="button" className={styles.confirmCancel} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={styles.confirmGo} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
