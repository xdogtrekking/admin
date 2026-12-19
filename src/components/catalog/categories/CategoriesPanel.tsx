"use client";

import { useEffect, useState } from "react";
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  DEFAULT_CATEGORY_ICON,
  categoryFromData,
  categoryIcon,
  deleteCategoryWithCascade,
  isCategoryIconId,
  newCatalogId,
  productFromData,
  storefrontCategoryUrl,
  type CategoryDoc,
  type ProductDoc,
  type PublishStatus,
} from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { Icon } from "@/components/Icon";
import { Shimmer } from "@/components/Shimmer";
import { CatalogIntro } from "../shared/CatalogIntro";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { nowIso, readError } from "../shared/status";
import { CategoryForm } from "./CategoryForm";
import styles from "../shared/catalog.module.css";

export function CategoriesPanel() {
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
      <CatalogIntro
        lines={[
          "Categories group gear on the shop, like Camping.",
          "Add a category, then use Link products to put gear in it.",
          "A product can sit in more than one category.",
        ]}
      />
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
        <div className={`${styles.table} ${styles.compactTable}`}>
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
