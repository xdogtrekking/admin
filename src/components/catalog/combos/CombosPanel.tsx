"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDocs, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import {
  comboFromData,
  productFromData,
  storefrontComboUrl,
  tagFromData,
  type ComboDoc,
  type ProductDoc,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { Shimmer } from "@/components/Shimmer";
import { CatalogIntro } from "../shared/CatalogIntro";
import { nowIso, readError } from "../shared/status";
import { ComboForm } from "./ComboForm";
import styles from "../shared/catalog.module.css";

export function CombosPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<ComboDoc[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [tags, setTags] = useState<TagDoc[]>([]);
  const [editing, setEditing] = useState<ComboDoc | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const db = getFirebaseFirestore();
      const [comboSnap, productSnap, tagSnap] = await Promise.all([
        getDocs(query(collection(db, "combos"), orderBy("updatedAt", "desc"))),
        getDocs(query(collection(db, "products"), orderBy("name", "asc"))),
        getDocs(query(collection(db, "tags"), orderBy("name", "asc"))),
      ]);
      setRows(comboSnap.docs.map((row) => comboFromData(row.id, row.data() as Record<string, unknown>)));
      setProducts(productSnap.docs.map((row) => productFromData(row.id, row.data() as Record<string, unknown>)));
      setTags(tagSnap.docs.map((row) => tagFromData(row.id, row.data() as Record<string, unknown>)));
      setMessage(comboSnap.empty ? "No combos yet." : "");
      setStatus("ready");
    } catch (error) {
      setStatus(readError(error) === "denied" ? "denied" : "error");
      setMessage(readError(error) === "denied" ? "This phone cannot read combos." : "Could not load combos.");
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function saveCombo(payload: ComboDoc, isNew: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const { publishedAt, ...rest } = payload;
      const body: Record<string, unknown> = { ...rest };
      if (publishedAt) body.publishedAt = publishedAt;
      else if (!isNew) body.publishedAt = null;
      await setDoc(doc(getFirebaseFirestore(), "combos", payload.id), body, { merge: !isNew });
      setCreating(false);
      setEditing(null);
      await reload();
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

  async function setComboStatus(combo: ComboDoc, next: ProductStatus) {
    setBusy(true);
    try {
      const updatedAt = nowIso();
      const patch: Record<string, unknown> = { status: next, updatedAt };
      if (next === "published") patch.publishedAt = updatedAt;
      await updateDoc(doc(getFirebaseFirestore(), "combos", combo.id), patch);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot update combo status yet." : "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  if (creating || editing) {
    return (
      <ComboForm
        initial={editing}
        products={products}
        tags={tags}
        busy={busy}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={(docPayload) => void saveCombo(docPayload, !editing)}
      />
    );
  }

  return (
    <div className={styles.desk}>
      <CatalogIntro
        lines={[
          "A combo is a pack of 2 or 3 products with one pack price.",
          "Add a combo, pick the products, and set the day prices.",
          "Checkout charges the pack price, not the sum of the items.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>Packs of 2 or 3 products.</p>
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add combo
        </button>
      </div>
      {status === "loading" ? <Shimmer width="100%" /> : null}
      {message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable}`}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {rows.map((row) => (
              <li key={row.id}>
                <div className={styles.row}>
                  <span className={styles.rowName}>{row.name || "Untitled"}</span>
                  <span className={styles.meta}>{storefrontComboUrl(row.pageSlug)}</span>
                  <span className={styles.meta}>{row.status}</span>
                  <div className={styles.rowActions}>
                    <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(row)}>
                      Edit
                    </button>
                    {row.status === "deleted" ? null : (
                      <button
                        type="button"
                        className={styles.ghost}
                        disabled={busy}
                        onClick={() => void setComboStatus(row, row.status === "published" ? "draft" : "published")}
                      >
                        {row.status === "published" ? "Unpublish" : "Publish"}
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
