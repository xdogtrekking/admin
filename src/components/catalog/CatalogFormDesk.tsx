"use client";

import { useEffect, useState } from "react";
import { deleteField, doc, getDoc, getDocs, collection, orderBy, query, setDoc } from "firebase/firestore";
import {
  cascadeRemoveMembership,
  categoryFromData,
  collectionFromData,
  comboFromData,
  compareTagsBySortOrder,
  newCatalogId,
  nextTagSortOrder,
  productFromData,
  tagFromData,
  type CategoryDoc,
  type CollectionDoc,
  type ComboDoc,
  type ProductDoc,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { catalogFormTitle, openCatalogList, type CatalogRoute } from "@/lib/catalog/routes";
import { getFirebaseFirestore } from "@/lib/firebase";
import { CategoryForm } from "./categories/CategoryForm";
import { CollectionForm } from "./collections/CollectionForm";
import { ComboForm } from "./combos/ComboForm";
import { ProductForm } from "./products/ProductForm";
import { CatalogFormHold } from "./shared/CatalogFormHold";
import { nowIso, readError } from "./shared/status";
import { TagForm } from "./tags/TagForm";
import styles from "./shared/catalog.module.css";

type FormRoute = Exclude<CatalogRoute, { mode: "list" }>;

function writeTagId(body: Record<string, unknown>, tagId: string, isNew: boolean) {
  if (tagId) {
    body.tagId = tagId;
    return;
  }
  delete body.tagId;
  if (!isNew) body.tagId = deleteField();
}

export function CatalogFormDesk({ route }: { route: FormRoute }) {
  const title = catalogFormTitle(route);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [product, setProduct] = useState<ProductDoc | null>(null);
  const [category, setCategory] = useState<CategoryDoc | null>(null);
  const [tag, setTag] = useState<TagDoc | null>(null);
  const [combo, setCombo] = useState<ComboDoc | null>(null);
  const [collectionRow, setCollectionRow] = useState<CollectionDoc | null>(null);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [categories, setCategories] = useState<CategoryDoc[]>([]);
  const [tags, setTags] = useState<TagDoc[]>([]);
  const [collections, setCollections] = useState<CollectionDoc[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatus("loading");
      setMessage("");
      try {
        const db = getFirebaseFirestore();
        const id = route.mode === "edit" ? route.id : null;
        if (route.kind === "products") {
          const [categorySnap, tagSnap, collectionSnap, record] = await Promise.all([
            getDocs(query(collection(db, "categories"), orderBy("name", "asc"))),
            getDocs(query(collection(db, "tags"), orderBy("name", "asc"))),
            getDocs(query(collection(db, "collections"), orderBy("name", "asc"))),
            id ? getDoc(doc(db, "products", id)) : Promise.resolve(null),
          ]);
          if (cancelled) return;
          setCategories(categorySnap.docs.map((row) => categoryFromData(row.id, row.data() as Record<string, unknown>)));
          setTags(
            tagSnap.docs
              .map((row) => tagFromData(row.id, row.data() as Record<string, unknown>))
              .sort(compareTagsBySortOrder),
          );
          setCollections(collectionSnap.docs.map((row) => collectionFromData(row.id, row.data() as Record<string, unknown>)));
          if (id && (!record || !record.exists())) {
            setStatus("missing");
            return;
          }
          setProduct(record && record.exists() ? productFromData(record.id, record.data() as Record<string, unknown>) : null);
        } else if (route.kind === "combos") {
          const [productSnap, tagSnap, categorySnap, collectionSnap, record] = await Promise.all([
            getDocs(query(collection(db, "products"), orderBy("name", "asc"))),
            getDocs(query(collection(db, "tags"), orderBy("name", "asc"))),
            getDocs(query(collection(db, "categories"), orderBy("name", "asc"))),
            getDocs(query(collection(db, "collections"), orderBy("name", "asc"))),
            id ? getDoc(doc(db, "combos", id)) : Promise.resolve(null),
          ]);
          if (cancelled) return;
          setProducts(productSnap.docs.map((row) => productFromData(row.id, row.data() as Record<string, unknown>)));
          setTags(
            tagSnap.docs
              .map((row) => tagFromData(row.id, row.data() as Record<string, unknown>))
              .sort(compareTagsBySortOrder),
          );
          setCategories(categorySnap.docs.map((row) => categoryFromData(row.id, row.data() as Record<string, unknown>)));
          setCollections(collectionSnap.docs.map((row) => collectionFromData(row.id, row.data() as Record<string, unknown>)));
          if (id && (!record || !record.exists())) {
            setStatus("missing");
            return;
          }
          setCombo(record && record.exists() ? comboFromData(record.id, record.data() as Record<string, unknown>) : null);
        } else if (route.kind === "collections") {
          const record = id ? await getDoc(doc(db, "collections", id)) : null;
          if (cancelled) return;
          if (id && (!record || !record.exists())) {
            setStatus("missing");
            return;
          }
          setCollectionRow(record && record.exists() ? collectionFromData(record.id, record.data() as Record<string, unknown>) : null);
        } else if (route.kind === "categories") {
          const record = id ? await getDoc(doc(db, "categories", id)) : null;
          if (cancelled) return;
          if (id && (!record || !record.exists())) {
            setStatus("missing");
            return;
          }
          setCategory(record && record.exists() ? categoryFromData(record.id, record.data() as Record<string, unknown>) : null);
        } else {
          const record = id ? await getDoc(doc(db, "tags", id)) : null;
          if (cancelled) return;
          if (id && (!record || !record.exists())) {
            setStatus("missing");
            return;
          }
          setTag(record && record.exists() ? tagFromData(record.id, record.data() as Record<string, unknown>) : null);
        }
        setStatus("ready");
      } catch (error) {
        if (cancelled) return;
        setStatus(readError(error) === "denied" ? "denied" : "error");
        setMessage(readError(error) === "denied" ? "This phone cannot read the catalogue yet." : "Could not load this form.");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [route.kind, route.mode, route.mode === "edit" ? route.id : ""]);

  function backToList() {
    openCatalogList(route.kind);
  }

  async function saveProduct(payload: ProductDoc, isNew: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const { publishedAt, ...rest } = payload;
      const body: Record<string, unknown> = { ...rest };
      body.pageSlug = payload.pageSlug;
      // Stored product quantity stays on the record. This save does not write or clear it.
      delete body.quantity;
      delete body.daysOverride;
      if (!isNew) body.daysOverride = deleteField();
      if (publishedAt) body.publishedAt = publishedAt;
      else if (!isNew) body.publishedAt = null;
      if (!isNew) {
        body.mode = deleteField();
        body.sku = deleteField();
        body.aliases = deleteField();
        body.cardImageUrl = deleteField();
        body.sell = deleteField();
      }
      if (payload.securityDeposit == null) {
        if (isNew) delete body.securityDeposit;
        else body.securityDeposit = deleteField();
      }
      if (payload.buyPrice == null) {
        if (isNew) delete body.buyPrice;
        else body.buyPrice = deleteField();
      }
      if (payload.gst == null) {
        if (isNew) delete body.gst;
        else body.gst = deleteField();
      }
      writeTagId(body, payload.tagId, isNew);
      await setDoc(doc(getFirebaseFirestore(), "products", payload.id), body, { merge: !isNew });
      backToList();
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

  async function saveCombo(payload: ComboDoc, isNew: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const { publishedAt, ...rest } = payload;
      const body: Record<string, unknown> = { ...rest };
      if (publishedAt) body.publishedAt = publishedAt;
      else if (!isNew) body.publishedAt = null;
      if (payload.securityDeposit == null) {
        if (isNew) delete body.securityDeposit;
        else body.securityDeposit = deleteField();
      }
      if (payload.buyPrice == null) {
        if (isNew) delete body.buyPrice;
        else body.buyPrice = deleteField();
      }
      if (payload.gst == null) {
        if (isNew) delete body.gst;
        else body.gst = deleteField();
      }
      writeTagId(body, payload.tagId, isNew);
      await setDoc(doc(getFirebaseFirestore(), "combos", payload.id), body, { merge: !isNew });
      backToList();
    } catch (error) {
      setMessage(
        readError(error) === "denied"
          ? "Staff write to combos is denied by Firestore rules. Rules need an isStaff() write allow on combos."
          : "Could not save this combo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveCategory(draft: { id?: string; name: string; pageSlug: string; status: ProductStatus; icon: string | null }) {
    setBusy(true);
    setMessage("");
    try {
      const id = draft.id ?? newCatalogId();
      const body: Record<string, unknown> = {
        id,
        name: draft.name,
        pageSlug: draft.pageSlug,
        status: draft.status,
        searchExportUpdatedAt: null,
        updatedAt: nowIso(),
      };
      if (draft.icon) body.icon = draft.icon;
      if (draft.id) {
        body.path = deleteField();
        body.parentId = deleteField();
        body.sortOrder = deleteField();
        body.searchExportPath = deleteField();
      }
      const db = getFirebaseFirestore();
      if (draft.status === "deleted") {
        try {
          await cascadeRemoveMembership(db, "categoryIds", id);
        } catch (error) {
          setMessage(
            readError(error) === "denied"
              ? "Staff write to categories is denied by Firestore rules."
              : "Could not unlink products. The category was not deleted. Try again.",
          );
          return;
        }
      }
      await setDoc(doc(db, "categories", id), body, { merge: Boolean(draft.id) });
      backToList();
    } catch (error) {
      setMessage(
        readError(error) === "denied" ? "Staff write to categories is denied by Firestore rules." : "Could not save this category.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveTag(draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: ProductStatus;
    sectionTitle: string | null;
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
      if (draft.sectionTitle) body.sectionTitle = draft.sectionTitle;
      else if (draft.id) body.sectionTitle = deleteField();
      if (draft.backgroundColor) body.backgroundColor = draft.backgroundColor;
      else if (draft.id) body.backgroundColor = deleteField();
      if (draft.textColor) body.textColor = draft.textColor;
      else if (draft.id) body.textColor = deleteField();
      const db = getFirebaseFirestore();
      if (!draft.id) {
        const snap = await getDocs(collection(db, "tags"));
        const existing = snap.docs.map((row) => tagFromData(row.id, row.data() as Record<string, unknown>));
        body.sortOrder = nextTagSortOrder(existing);
      }
      await setDoc(doc(db, "tags", id), body, { merge: Boolean(draft.id) });
      backToList();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff write to tags is denied by Firestore rules." : "Could not save this tag.");
    } finally {
      setBusy(false);
    }
  }

  async function saveCollection(payload: CollectionDoc, isNew: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const body: Record<string, unknown> = { ...payload };
      if (!isNew) {
        body.discount = deleteField();
        body.description = deleteField();
      }
      const db = getFirebaseFirestore();
      if (payload.status === "deleted") {
        try {
          await cascadeRemoveMembership(db, "collectionIds", payload.id);
        } catch (error) {
          setMessage(
            readError(error) === "denied"
              ? "Staff write to Collections is denied by Firestore rules."
              : "Could not unlink products. The collection was not deleted. Try again.",
          );
          return;
        }
      }
      await setDoc(doc(db, "collections", payload.id), body, { merge: !isNew });
      backToList();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff write to Collections is denied by Firestore rules." : "Could not save Collections.");
    } finally {
      setBusy(false);
    }
  }

  if (status === "loading") return <CatalogFormHold title={title} />;
  if (status === "missing") return <p className={styles.note}>This record was not found.</p>;
  if (status === "denied" || status === "error") return <p className={styles.error}>{message}</p>;

  return (
    <>
      {message ? <p className={styles.error}>{message}</p> : null}
      {route.kind === "products" ? (
        <ProductForm
          initial={route.mode === "edit" ? product : null}
          categories={categories}
          tags={tags}
          collections={collections}
          busy={busy}
          onCancel={backToList}
          onSave={(payload) => void saveProduct(payload, route.mode === "new")}
        />
      ) : null}
      {route.kind === "combos" ? (
        <ComboForm
          initial={route.mode === "edit" ? combo : null}
          products={products}
          categories={categories}
          tags={tags}
          collections={collections}
          busy={busy}
          onCancel={backToList}
          onSave={(payload) => void saveCombo(payload, route.mode === "new")}
        />
      ) : null}
      {route.kind === "categories" ? (
        <CategoryForm
          initial={route.mode === "edit" ? category : null}
          busy={busy}
          onCancel={backToList}
          onSave={(draft) => void saveCategory(draft)}
        />
      ) : null}
      {route.kind === "tags" ? (
        <TagForm initial={route.mode === "edit" ? tag : null} busy={busy} onCancel={backToList} onSave={(draft) => void saveTag(draft)} />
      ) : null}
      {route.kind === "collections" ? (
        <CollectionForm
          initial={route.mode === "edit" ? collectionRow : null}
          busy={busy}
          onCancel={backToList}
          onSave={(payload) => void saveCollection(payload, route.mode === "new")}
        />
      ) : null}
    </>
  );
}
