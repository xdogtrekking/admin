"use client";

import { useEffect, useState } from "react";
import { collection, deleteField, doc, getDocs, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import {
  DEFAULT_TAG_BACKGROUND_COLOR,
  DEFAULT_TAG_TEXT_COLOR,
  newCatalogId,
  storefrontTagUrl,
  tagBackgroundColor,
  tagFromData,
  tagTextColor,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { CatalogIntro } from "../shared/CatalogIntro";
import { CatalogListHold } from "../shared/CatalogListHold";
import { CatalogOpenLink } from "../shared/CatalogOpenLink";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { ShowDeletedToggle } from "../shared/ShowDeletedToggle";
import { nowIso, readError, visibleInList } from "../shared/status";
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
  const [showDeleted, setShowDeleted] = useState(false);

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
    status: ProductStatus;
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

  async function setTagStatus(tag: TagDoc, next: ProductStatus) {
    setBusy(true);
    try {
      await updateDoc(doc(getFirebaseFirestore(), "tags", tag.id), { status: next, updatedAt: nowIso() });
      await reload();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot update tag status yet." : "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  async function removeTag() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    await setTagStatus(target, "deleted");
  }

  const visible = rows.filter((row) => visibleInList(row.status, showDeleted));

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
          "For example, New.",
        ]}
      />
      <div className={styles.toolbar}>
        <p className={styles.note}>
          Defaults in code: bg {DEFAULT_TAG_BACKGROUND_COLOR}, text {DEFAULT_TAG_TEXT_COLOR}
        </p>
        <ShowDeletedToggle value={showDeleted} onChange={setShowDeleted} />
        <button type="button" className={styles.primary} disabled={busy || status === "denied"} onClick={() => setCreating(true)}>
          Add tag
        </button>
      </div>
      {status === "loading" ? <CatalogListHold kind="tags" /> : null}
      {status !== "loading" && message ? <p className={status === "error" || status === "denied" ? styles.error : styles.note}>{message}</p> : null}
      {status === "ready" && rows.length > 0 && visible.length === 0 ? (
        <p className={styles.note}>No current tags. Turn on Show deleted to see deleted records.</p>
      ) : null}
      {status === "ready" && visible.length > 0 ? (
        <div className={`${styles.table} ${styles.compactTable} ${styles.taxonomyTable}`}>
          <div className={styles.head}>
            <span>Name</span>
            <span>Path</span>
            <span>Colours</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          <ul className={styles.rows}>
            {visible.map((row) => (
              <li key={row.id}>
                <div className={row.status === "deleted" ? `${styles.row} ${styles.deletedRow}` : styles.row}>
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
                  <span className={styles.meta}>{row.status}</span>
                  <div className={styles.rowActions}>
                    {row.status === "deleted" ? (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setTagStatus(row, "draft")}>
                          Convert to draft
                        </button>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setTagStatus(row, "published")}>
                          Publish
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => setEditing(row)}>
                          Edit
                        </button>
                        {row.status === "draft" ? (
                          <button type="button" className={styles.ghost} disabled={busy} onClick={() => void setTagStatus(row, "published")}>
                            Publish
                          </button>
                        ) : null}
                        <button type="button" className={styles.danger} disabled={busy} onClick={() => setConfirmDelete(row)}>
                          Delete
                        </button>
                      </>
                    )}
                    <CatalogOpenLink path={storefrontTagUrl(row.pageSlug)} pageSlug={row.pageSlug} name={row.name || "this tag"} />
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
          body="This keeps the tag and sets status to deleted. Staff can convert it to draft or publish it."
          confirmLabel="Mark deleted"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void removeTag()}
        />
      ) : null}
    </div>
  );
}
