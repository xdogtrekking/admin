"use client";

import { useEffect, useState } from "react";
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import {
  DEFAULT_CATEGORY_ICON,
  cascadeRemoveMembership,
  categoryFromData,
  categoryIcon,
  isCategoryIconId,
  productFromData,
  storefrontCategoryUrl,
  type CategoryDoc,
  type ProductDoc,
  type ProductStatus,
} from "@/lib/catalog";
import { openCatalogCreate, openCatalogEdit } from "@/lib/catalog/routes";
import { getFirebaseFirestore } from "@/lib/firebase";
import { CatalogIntro } from "../shared/CatalogIntro";
import { CatalogListHold } from "../shared/CatalogListHold";
import { CatalogOpenLink } from "../shared/CatalogOpenLink";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { ShowDeletedToggle } from "../shared/ShowDeletedToggle";
import { nowIso, readError, visibleInList } from "../shared/status";
import { CategoryIcon } from "./CategoryIcon";
import styles from "../shared/catalog.module.css";

export function CategoriesPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<CategoryDoc[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [linking, setLinking] = useState<CategoryDoc | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CategoryDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);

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

  async function setCategoryStatus(category: CategoryDoc, next: ProductStatus) {
    setBusy(true);
    try {
      const db = getFirebaseFirestore();
      if (next === "deleted") {
        try {
          await cascadeRemoveMembership(db, "categoryIds", category.id);
        } catch (error) {
          setMessage(
            readError(error) === "denied"
              ? "Staff cannot update category status yet."
              : "Could not unlink products. The category was not deleted. Try again.",
          );
          return;
        }
      }
      await updateDoc(doc(db, "categories", category.id), { status: next, updatedAt: nowIso() });
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot update category status yet." : "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    await setCategoryStatus(target, "deleted");
  }

  const visible = rows.filter((row) => visibleInList(row.status, showDeleted));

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

  if (linking) {
    return (
      <div className={styles.form}>
        <h2 className={styles.formTitle}>Link products — {linking.name}</h2>
        <p className={styles.hint}>Add or remove this category id on product categoryIds.</p>
        <div className={styles.checkGrid}>
          {products
            .filter((product) => product.status !== "deleted" || product.categoryIds.includes(linking.id))
            .map((product) => (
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
        {products.filter((product) => product.status !== "deleted" || product.categoryIds.includes(linking.id)).length === 0 ? (
          <p className={styles.note}>No products to link.</p>
        ) : null}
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
      <CatalogIntro
        lines={[
          "Categories group gear on the shop, like Camping.",
          "Add a category, then use Link products to put gear in it.",
          "For example, camping gear.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>
          Default icon in code: <code>{DEFAULT_CATEGORY_ICON}</code>
        </p>
        <ShowDeletedToggle value={showDeleted} onChange={setShowDeleted} />
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => openCatalogCreate("categories")}>
          Add category
        </button>
      </div>
      {status === "loading" ? <CatalogListHold kind="categories" /> : null}
      {status !== "loading" && message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 && visible.length === 0 ? (
        <p className={styles.note}>No current categories. Turn on Show deleted to see deleted records.</p>
      ) : null}
      {status === "ready" && visible.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable} ${styles.categoryTable}`}>
          <div className={styles.head}>
            <span>Icon</span>
            <span>Name</span>
            <span>Path</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {visible.map((row) => {
              const iconValue = categoryIcon(row.icon);
              return (
                <li key={row.id}>
                  <div className={row.status === "deleted" ? `${styles.row} ${styles.deletedRow}` : styles.row}>
                    <span
                      className={styles.iconSwatch}
                      title={row.icon && isCategoryIconId(row.icon) ? `Icon: ${row.icon}` : `Default: ${DEFAULT_CATEGORY_ICON}`}
                    >
                      <CategoryIcon name={iconValue} size={16} />
                    </span>
                    <span className={styles.rowName}>{row.name}</span>
                    <span className={styles.meta}>{storefrontCategoryUrl(row.pageSlug)}</span>
                    <span className={styles.meta}>{row.status}</span>
                    <div className={styles.rowActions}>
                      {row.status === "deleted" ? (
                        <>
                          <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setCategoryStatus(row, "draft")}>
                            Convert to draft
                          </button>
                          <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setCategoryStatus(row, "published")}>
                            Publish
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className={styles.ghost} disabled={busy} onClick={() => openCatalogEdit("categories", row.id)}>
                            Edit
                          </button>
                          {row.status === "draft" ? (
                            <>
                              <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setCategoryStatus(row, "published")}>
                                Publish
                              </button>
                              <button type="button" className={styles.ghost} disabled={busy} onClick={() => setLinking(row)}>
                                Link products
                              </button>
                            </>
                          ) : null}
                          <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(row)}>
                            Delete
                          </button>
                        </>
                      )}
                      <CatalogOpenLink path={storefrontCategoryUrl(row.pageSlug)} pageSlug={row.pageSlug} name={row.name || "this category"} />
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
          title={`Mark ${confirmDelete.name} deleted?`}
          body="This keeps the category and sets status to deleted. Products will be unlinked. Staff can convert it to draft or publish it."
          confirmLabel="Mark deleted"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void confirmRemove()}
        />
      ) : null}
    </div>
  );
}
