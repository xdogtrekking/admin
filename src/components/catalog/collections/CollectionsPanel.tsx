"use client";

import { useEffect, useState } from "react";
import { collection, deleteField, doc, getDocs, orderBy, query, setDoc } from "firebase/firestore";
import {
  collectionFromData,
  deleteCollectionWithCascade,
  newCatalogId,
  storefrontCollectionUrl,
  type CollectionDoc,
  type PublishStatus,
} from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { Shimmer } from "@/components/Shimmer";
import { CatalogIntro } from "../shared/CatalogIntro";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { nowIso, readError } from "../shared/status";
import { CollectionForm } from "./CollectionForm";
import styles from "../shared/catalog.module.css";

export function CollectionsPanel() {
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
      <CatalogIntro
        lines={[
          "A collection is a shop page for a theme or sale.",
          "Add a collection and set the discount.",
          "Tick that collection on each product that belongs on the page.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>Theme and sale pages.</p>
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add Collections
        </button>
      </div>
      {status === "loading" ? <Shimmer width="100%" /> : null}
      {message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable}`}>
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
