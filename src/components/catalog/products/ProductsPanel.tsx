"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDocs, orderBy, query, updateDoc } from "firebase/firestore";
import { productFromData, storefrontProductUrl, type ProductDoc, type ProductStatus } from "@/lib/catalog";
import { openCatalogCreate, openCatalogEdit } from "@/lib/catalog/routes";
import { getFirebaseFirestore } from "@/lib/firebase";
import { CatalogIntro } from "../shared/CatalogIntro";
import { CatalogListHold } from "../shared/CatalogListHold";
import { CatalogOpenLink } from "../shared/CatalogOpenLink";
import { ProductThumb } from "../shared/ProductThumb";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { ShowDeletedToggle } from "../shared/ShowDeletedToggle";
import { nowIso, readError, visibleInList } from "../shared/status";
import styles from "../shared/catalog.module.css";

export function ProductsPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ProductDoc | null>(null);

  async function reload() {
    setStatus("loading");
    try {
      const productSnap = await getDocs(query(collection(getFirebaseFirestore(), "products"), orderBy("updatedAt", "desc")));
      setProducts(productSnap.docs.map((row) => productFromData(row.id, row.data() as Record<string, unknown>)));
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
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => openCatalogCreate("products")}>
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
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => openCatalogEdit("products", product.id)}>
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
