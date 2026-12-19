"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDocs, orderBy, query, updateDoc } from "firebase/firestore";
import { comboFromData, storefrontComboUrl, type ComboDoc, type ProductStatus } from "@/lib/catalog";
import { openCatalogCreate, openCatalogEdit } from "@/lib/catalog/routes";
import { getFirebaseFirestore } from "@/lib/firebase";
import { CatalogIntro } from "../shared/CatalogIntro";
import { CatalogListHold } from "../shared/CatalogListHold";
import { CatalogOpenLink } from "../shared/CatalogOpenLink";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { ShowDeletedToggle } from "../shared/ShowDeletedToggle";
import { nowIso, readError, visibleInList } from "../shared/status";
import styles from "../shared/catalog.module.css";

export function CombosPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<ComboDoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ComboDoc | null>(null);

  async function reload() {
    setStatus("loading");
    try {
      const comboSnap = await getDocs(query(collection(getFirebaseFirestore(), "combos"), orderBy("updatedAt", "desc")));
      setRows(comboSnap.docs.map((row) => comboFromData(row.id, row.data() as Record<string, unknown>)));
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

  async function confirmRemove() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    await setComboStatus(target, "deleted");
  }

  const visible = rows.filter((row) => visibleInList(row.status, showDeleted));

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
        <p className={styles.note}>Packs of 2 or 3 products. Show deleted is off until you turn it on.</p>
        <ShowDeletedToggle value={showDeleted} onChange={setShowDeleted} />
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => openCatalogCreate("combos")}>
          Add combo
        </button>
      </div>
      {status === "loading" ? <CatalogListHold kind="combos" /> : null}
      {status !== "loading" && message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 && visible.length === 0 ? (
        <p className={styles.note}>No current combos. Turn on Show deleted to see deleted records.</p>
      ) : null}
      {status === "ready" && visible.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable}`}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {visible.map((row) => (
              <li key={row.id}>
                <div className={row.status === "deleted" ? `${styles.row} ${styles.deletedRow}` : styles.row}>
                  <span className={styles.rowName}>{row.name || "Untitled"}</span>
                  <span className={styles.meta}>{storefrontComboUrl(row.pageSlug)}</span>
                  <span className={styles.meta}>{row.status}</span>
                  <div className={styles.rowActions}>
                    {row.status === "deleted" ? (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setComboStatus(row, "draft")}>
                          Convert to draft
                        </button>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setComboStatus(row, "published")}>
                          Publish
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => openCatalogEdit("combos", row.id)}>
                          Edit
                        </button>
                        {row.status === "draft" ? (
                          <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setComboStatus(row, "published")}>
                            Publish
                          </button>
                        ) : null}
                        <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(row)}>
                          Delete
                        </button>
                      </>
                    )}
                    <CatalogOpenLink path={storefrontComboUrl(row.pageSlug)} pageSlug={row.pageSlug} name={row.name || "this combo"} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title={`Mark ${confirmDelete.name || "this combo"} deleted?`}
          body="This keeps the combo and sets status to deleted. Staff can convert it to draft or publish it."
          confirmLabel="Mark deleted"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void confirmRemove()}
        />
      ) : null}
    </div>
  );
}
