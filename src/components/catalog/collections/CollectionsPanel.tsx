"use client";

import { useEffect, useState } from "react";
import { collection, deleteField, doc, getDocs, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import {
  cascadeRemoveMembership,
  collectionFromData,
  newCatalogId,
  productFromData,
  storefrontCollectionUrl,
  type CollectionDoc,
  type ProductDoc,
  type ProductStatus,
} from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { CatalogIntro } from "../shared/CatalogIntro";
import { CatalogListHold } from "../shared/CatalogListHold";
import { CatalogOpenLink } from "../shared/CatalogOpenLink";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { ShowDeletedToggle } from "../shared/ShowDeletedToggle";
import { nowIso, readError, visibleInList } from "../shared/status";
import { CollectionForm } from "./CollectionForm";
import styles from "../shared/catalog.module.css";

export function CollectionsPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<CollectionDoc[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CollectionDoc | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CollectionDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const db = getFirebaseFirestore();
      const [snap, productSnap] = await Promise.all([
        getDocs(query(collection(db, "collections"), orderBy("name", "asc"))),
        getDocs(query(collection(db, "products"), orderBy("name", "asc"))),
      ]);
      setRows(snap.docs.map((row) => collectionFromData(row.id, row.data() as Record<string, unknown>)));
      setProducts(productSnap.docs.map((row) => productFromData(row.id, row.data() as Record<string, unknown>)));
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
    status: ProductStatus;
    discountType: "percent" | "fixed";
    discountValue: number;
    ogImageUrl: string;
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
        ogImageUrl: draft.ogImageUrl,
        updatedAt: nowIso(),
      };
      if (draft.id) body.description = deleteField();
      const db = getFirebaseFirestore();
      if (draft.status === "deleted") {
        try {
          await cascadeRemoveMembership(db, "collectionIds", id);
        } catch (error) {
          setMessage(
            readError(error) === "denied"
              ? "Staff write to Collections is denied by Firestore rules."
              : "Could not unlink products. The collection was not deleted. Try again.",
          );
          return;
        }
      }
      await setDoc(doc(db, "collections", id), body, { merge: Boolean(draft.id) });
      setCreating(false);
      setEditing(null);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff write to Collections is denied by Firestore rules." : "Could not save Collections.");
    } finally {
      setBusy(false);
    }
  }

  async function setCollectionStatus(row: CollectionDoc, next: ProductStatus) {
    setBusy(true);
    try {
      const db = getFirebaseFirestore();
      if (next === "deleted") {
        try {
          await cascadeRemoveMembership(db, "collectionIds", row.id);
        } catch (error) {
          setMessage(
            readError(error) === "denied"
              ? "Staff cannot update collection status yet."
              : "Could not unlink products. The collection was not deleted. Try again.",
          );
          return;
        }
      }
      await updateDoc(doc(db, "collections", row.id), { status: next, updatedAt: nowIso() });
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot update collection status yet." : "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCollection() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    await setCollectionStatus(target, "deleted");
  }

  const visible = rows.filter((row) => visibleInList(row.status, showDeleted));

  if (creating || editing) {
    return (
      <CollectionForm
        initial={editing}
        products={products}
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
      <CatalogIntro
        lines={[
          "A collection is a shop page for a theme or sale.",
          "Add a collection and set the discount.",
          "Tick that collection on each product that belongs on the page.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>Theme and sale pages.</p>
        <ShowDeletedToggle value={showDeleted} onChange={setShowDeleted} />
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add Collections
        </button>
      </div>
      {status === "loading" ? <CatalogListHold kind="collections" /> : null}
      {status !== "loading" && message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 && visible.length === 0 ? (
        <p className={styles.note}>No current collections. Turn on Show deleted to see deleted records.</p>
      ) : null}
      {status === "ready" && visible.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable} ${styles.taxonomyTable}`}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Discount</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {visible.map((row) => (
              <li key={row.id}>
                <div className={row.status === "deleted" ? `${styles.row} ${styles.deletedRow}` : styles.row}>
                  <span className={styles.rowName}>{row.name}</span>
                  <span className={styles.meta}>{storefrontCollectionUrl(row.pageSlug)}</span>
                  <span className={styles.meta}>
                    {row.discount.type === "percent" ? `${row.discount.value}%` : `₹${row.discount.value}`}
                  </span>
                  <span className={styles.meta}>{row.status}</span>
                  <div className={styles.rowActions}>
                    {row.status === "deleted" ? (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setCollectionStatus(row, "draft")}>
                          Convert to draft
                        </button>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setCollectionStatus(row, "published")}>
                          Publish
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(row)}>
                          Edit
                        </button>
                        {row.status === "draft" ? (
                          <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setCollectionStatus(row, "published")}>
                            Publish
                          </button>
                        ) : null}
                        <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(row)}>
                          Delete
                        </button>
                      </>
                    )}
                    <CatalogOpenLink path={storefrontCollectionUrl(row.pageSlug)} pageSlug={row.pageSlug} name={row.name || "this collection"} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title={`Mark ${confirmDelete.name} deleted?`}
          body="This keeps the collection and sets status to deleted. Products will be unlinked. Staff can convert it to draft or publish it."
          confirmLabel="Mark deleted"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void removeCollection()}
        />
      ) : null}
    </div>
  );
}
