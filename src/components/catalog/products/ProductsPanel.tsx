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
import { CatalogIntro } from "../shared/CatalogIntro";
import { CatalogListHold } from "../shared/CatalogListHold";
import { CatalogOpenLink } from "../shared/CatalogOpenLink";
import { ProductThumb } from "../shared/ProductThumb";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { ShowDeletedToggle } from "../shared/ShowDeletedToggle";
import { nowIso, readError, visibleInList } from "../shared/status";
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
  const [showDeleted, setShowDeleted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ProductDoc | null>(null);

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
      // Create and edit both write the form pageSlug. A changed slug replaces the stored one.
      body.pageSlug = payload.pageSlug;
      // Stored product quantity stays on the record. This save does not write or clear it.
      delete body.quantity;
      // Offered rental lengths are the day-to-price rows. Do not keep a separate Days list.
      delete body.daysOverride;
      if (!isNew) body.daysOverride = deleteField();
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

  async function confirmRemove() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    await setProductStatus(target, "deleted");
  }

  const visible = products.filter((product) => visibleInList(product.status, showDeleted));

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
          "For example, a GoPro.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>Draft and published products. Show deleted is off until you turn it on.</p>
        <ShowDeletedToggle value={showDeleted} onChange={setShowDeleted} />
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add product
        </button>
      </div>
      {status === "loading" ? <CatalogListHold kind="products" /> : null}
      {status !== "loading" && message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && products.length > 0 && visible.length === 0 ? (
        <p className={styles.note}>No current products. Turn on Show deleted to see deleted records.</p>
      ) : null}
      {status === "ready" && visible.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable} ${styles.productTable}`}>
          <div className={styles.head}>
            <span>Image</span>
            <span>Name</span>
            <span>Page slug</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {visible.map((product) => (
              <li key={product.id}>
                <div className={product.status === "deleted" ? `${styles.row} ${styles.deletedRow}` : styles.row}>
                  <ProductThumb product={product} />
                  <span className={styles.rowName}>{product.name || "Untitled"}</span>
                  <span className={styles.meta}>{storefrontProductUrl(product.pageSlug)}</span>
                  <span className={styles.meta}>{product.status}</span>
                  <div className={styles.rowActions}>
                    {product.status === "deleted" ? (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setProductStatus(product, "draft")}>
                          Convert to draft
                        </button>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setProductStatus(product, "published")}>
                          Publish
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(product)}>
                          Edit
                        </button>
                        {product.status === "draft" ? (
                          <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setProductStatus(product, "published")}>
                            Publish
                          </button>
                        ) : null}
                        <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(product)}>
                          Delete
                        </button>
                      </>
                    )}
                    <CatalogOpenLink path={storefrontProductUrl(product.pageSlug)} pageSlug={product.pageSlug} name={product.name || "this product"} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title={`Mark ${confirmDelete.name || "this product"} deleted?`}
          body="This keeps the product and sets status to deleted. Staff can convert it to draft or publish it."
          confirmLabel="Mark deleted"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void confirmRemove()}
        />
      ) : null}
    </div>
  );
}
