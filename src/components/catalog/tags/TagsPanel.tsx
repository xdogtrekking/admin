"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { collection, deleteField, doc, getDocs, updateDoc, writeBatch } from "firebase/firestore";
import {
  compareTagsBySortOrder,
  neighborSwapSortOrders,
  storefrontTagUrl,
  tagBackgroundColor,
  tagFromData,
  tagTextColor,
  type ProductStatus,
  type TagDoc,
} from "@/lib/catalog";
import { openCatalogCreate, openCatalogEdit } from "@/lib/catalog/routes";
import { getFirebaseFirestore } from "@/lib/firebase";
import { CatalogListFrame } from "../shared/CatalogListFrame";
import { CatalogListHold } from "../shared/CatalogListHold";
import { CatalogOpenLink } from "../shared/CatalogOpenLink";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { nowIso, readError, visibleInList } from "../shared/status";
import styles from "../shared/catalog.module.css";

const swapThreshold = 40;

function withSortOrder(tag: TagDoc, sortOrder: number | undefined, updatedAt: string): TagDoc {
  const next = { ...tag, updatedAt };
  if (sortOrder === undefined) delete next.sortOrder;
  else next.sortOrder = sortOrder;
  return next;
}

export function TagsPanel() {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<TagDoc[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<TagDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [swipingIndex, setSwipingIndex] = useState<number | null>(null);
  const [swipeDy, setSwipeDy] = useState(0);
  const swipe = useRef<{ index: number; y: number; pointerId: number } | null>(null);

  async function reload() {
    setStatus("loading");
    try {
      const snap = await getDocs(collection(getFirebaseFirestore(), "tags"));
      const next = snap.docs
        .map((row) => tagFromData(row.id, row.data() as Record<string, unknown>))
        .sort(compareTagsBySortOrder);
      setRows(next);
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

  const visible = rows.filter((row) => visibleInList(row.status, showDeleted));

  async function persistNeighborSwap(fromIndex: number, toIndex: number) {
    const lo = Math.min(fromIndex, toIndex);
    const hi = Math.max(fromIndex, toIndex);
    if (hi !== lo + 1) return;
    const upper = visible[lo];
    const lower = visible[hi];
    if (!upper || !lower || busy) return;
    const writes = neighborSwapSortOrders(upper, lower, rows);
    const updatedAt = nowIso();
    setBusy(true);
    setRows((current) =>
      current
        .map((tag) => {
          if (tag.id === upper.id) return withSortOrder(tag, writes.upper, updatedAt);
          if (tag.id === lower.id) return withSortOrder(tag, writes.lower, updatedAt);
          return tag;
        })
        .sort(compareTagsBySortOrder),
    );
    try {
      const db = getFirebaseFirestore();
      const batch = writeBatch(db);
      const patch = (order: number | undefined) =>
        order === undefined ? { sortOrder: deleteField(), updatedAt } : { sortOrder: order, updatedAt };
      batch.update(doc(db, "tags", upper.id), patch(writes.upper));
      batch.update(doc(db, "tags", lower.id), patch(writes.lower));
      await batch.commit();
    } catch (error) {
      setMessage(readError(error) === "denied" ? "Staff cannot update tag order yet." : "Could not save tag order.");
      await reload();
    } finally {
      setBusy(false);
    }
  }

  function beginSwipe(event: PointerEvent<HTMLLIElement>, index: number) {
    if (busy || event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("button, a")) return;
    swipe.current = { index, y: event.clientY, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    setSwipingIndex(index);
    setSwipeDy(0);
  }

  function moveSwipe(event: PointerEvent<HTMLLIElement>) {
    const start = swipe.current;
    if (!start || event.pointerId !== start.pointerId) return;
    setSwipeDy(event.clientY - start.y);
  }

  function endSwipe(event: PointerEvent<HTMLLIElement>) {
    const start = swipe.current;
    if (!start || event.pointerId !== start.pointerId) return;
    const dy = event.clientY - start.y;
    swipe.current = null;
    setSwipingIndex(null);
    setSwipeDy(0);
    if (dy <= -swapThreshold && start.index > 0) void persistNeighborSwap(start.index, start.index - 1);
    else if (dy >= swapThreshold && start.index < visible.length - 1) void persistNeighborSwap(start.index, start.index + 1);
  }

  function onRowKey(event: KeyboardEvent<HTMLLIElement>, index: number) {
    if (busy || event.target !== event.currentTarget) return;
    if (event.key === "ArrowUp" && index > 0) {
      event.preventDefault();
      void persistNeighborSwap(index, index - 1);
    } else if (event.key === "ArrowDown" && index < visible.length - 1) {
      event.preventDefault();
      void persistNeighborSwap(index, index + 1);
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

  return (
    <CatalogListFrame
      kind="tags"
      showDeleted={showDeleted}
      onShowDeleted={setShowDeleted}
      onAdd={() => openCatalogCreate("tags")}
      addDisabled={busy || status === "denied"}
    >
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
            {visible.map((row, index) => (
              <li
                key={row.id}
                className={styles.tagItem}
                tabIndex={0}
                aria-label={`${row.name}. Swipe or press arrow keys to swap order.`}
                onPointerDown={(event) => beginSwipe(event, index)}
                onPointerMove={moveSwipe}
                onPointerUp={endSwipe}
                onPointerCancel={endSwipe}
                onKeyDown={(event) => onRowKey(event, index)}
              >
                <div
                  className={[
                    styles.row,
                    row.status === "deleted" ? styles.deletedRow : "",
                    styles.tagRow,
                    swipingIndex === index ? styles.tagRowSwiping : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={swipingIndex === index && swipeDy ? { transform: `translateY(${swipeDy}px)` } : undefined}
                >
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
                        <button type="button" className={styles.ghost} disabled={busy} onClick={() => openCatalogEdit("tags", row.id)}>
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
    </CatalogListFrame>
  );
}
