"use client";

import { useEffect, useState } from "react";
import { collection, deleteField, doc, getDocs, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import {
  categoryFromData,
  collectionFromData,
  productFromData,
  storefrontProductUrl,
  tagFromData,
  type CategoryDoc,
  type CollectionDoc,
  type ProductDoc,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { Shimmer } from "@/components/Shimmer";
import { CatalogIntro } from "../shared/CatalogIntro";
import { nowIso, readError } from "../shared/status";
import { ProductForm } from "./ProductForm";
import styles from "../shared/catalog.module.css";

export function ProductsPanel() {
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
      // Drop legacy mode/sku/aliases/cardImageUrl/sell from older product docs.
      if (!isNew) {
        body.mode = deleteField();
        body.sku = deleteField();
        body.aliases = deleteField();
        body.cardImageUrl = deleteField();
        body.sell = deleteField();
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
      <CatalogIntro
        lines={[
          "This page is the gear list for the shop.",
          "Add a product, then fill in the name, photos, and day prices.",
          "Publish it when customers should see it.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>Draft, published, and deleted products.</p>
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
        <div className={`${styles.table} ${styles.compactTable}`}>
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
