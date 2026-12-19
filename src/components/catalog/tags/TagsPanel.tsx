"use client";

import { useEffect, useState } from "react";
import { collection, deleteDoc, deleteField, doc, getDocs, orderBy, query, setDoc } from "firebase/firestore";
import {
  DEFAULT_TAG_BACKGROUND_COLOR,
  DEFAULT_TAG_TEXT_COLOR,
  newCatalogId,
  storefrontTagUrl,
  tagBackgroundColor,
  tagFromData,
  tagTextColor,
  type PublishStatus,
  type TagDoc,
} from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { Shimmer } from "@/components/Shimmer";
import { CatalogIntro } from "../shared/CatalogIntro";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { nowIso, readError } from "../shared/status";
import { TagForm } from "./TagForm";
import styles from "../shared/catalog.module.css";

export function TagsPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<TagDoc[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<TagDoc | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TagDoc | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    setStatus("loading");
    try {
      const snap = await getDocs(query(collection(getFirebaseFirestore(), "tags"), orderBy("name", "asc")));
      setRows(snap.docs.map((row) => tagFromData(row.id, row.data() as Record<string, unknown>)));
      setMessage(snap.empty ? "No tags yet." : "");
      setStatus("ready");
    } catch (error) {
      setStatus(readError(error) === "denied" ? "denied" : "error");
      setMessage(readError(error) === "denied" ? "This phone cannot read tags." : "Could not load tags.");
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function saveTag(draft: {
    id?: string;
    name: string;
    pageSlug: string;
    status: PublishStatus;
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
      if (draft.backgroundColor) body.backgroundColor = draft.backgroundColor;
      else if (draft.id) body.backgroundColor = deleteField();
      if (draft.textColor) body.textColor = draft.textColor;
      else if (draft.id) body.textColor = deleteField();
      await setDoc(doc(getFirebaseFirestore(), "tags", id), body, { merge: Boolean(draft.id) });
      setCreating(false);
      setEditing(null);
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff write to tags is denied by Firestore rules." : "Could not save this tag.");
    } finally {
      setBusy(false);
    }
  }

  async function removeTag() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    setBusy(true);
    try {
      await deleteDoc(doc(getFirebaseFirestore(), "tags", target.id));
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot delete tags yet." : "Could not delete tag.");
    } finally {
      setBusy(false);
    }
  }

  if (creating || editing) {
    return (
      <TagForm
        initial={editing}
        busy={busy}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={(draft) => void saveTag(draft)}
      />
    );
  }

  return (
    <div className={styles.desk}>
      <CatalogIntro
        lines={[
          "Tags are short labels, like New.",
          "Add a tag here, then tick it on a product.",
          "Customers can use tags to find that gear.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>
          Defaults in code: bg {DEFAULT_TAG_BACKGROUND_COLOR}, text {DEFAULT_TAG_TEXT_COLOR}
        </p>
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add tag
        </button>
      </div>
      {status === "loading" ? <Shimmer width="100%" /> : null}
      {message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable}`}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Colours</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {rows.map((row) => (
              <li key={row.id}>
                <div className={styles.row}>
                  <span className={styles.rowName}>{row.name}</span>
                  <span className={styles.meta}>{storefrontTagUrl(row.pageSlug)}</span>
                  <span
                    className={styles.chip}
                    style={{
                      background: tagBackgroundColor(row.backgroundColor),
                      color: tagTextColor(row.textColor),
                    }}
                  >
                    {row.name || "tag"}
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
          body="Tag delete does not cascade off products yet (undecided in docs)."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void removeTag()}
        />
      ) : null}
    </div>
  );
}
