"use client";

import type { ReactNode } from "react";
import { CatalogIntro } from "./CatalogIntro";
import type { CatalogListKind } from "./CatalogListHold";
import { DEFAULT_CATEGORY_ICON } from "@/lib/catalog";
import { catalogListAddLabel, catalogListIntro, catalogListNote } from "./catalogListCopy";
import { ShowDeletedToggle } from "./ShowDeletedToggle";
import styles from "./catalog.module.css";

/** Description, toolbar, and list slot. The pending hold uses this same frame as the loaded list. */
export function CatalogListFrame({
  kind,
  showDeleted = false,
  onShowDeleted,
  onAdd,
  addDisabled = false,
  children,
}: {
  kind: CatalogListKind;
  showDeleted?: boolean;
  onShowDeleted?: (value: boolean) => void;
  onAdd?: () => void;
  addDisabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles.desk}>
      <CatalogIntro lines={catalogListIntro[kind]} />
      <div className={styles.toolbar}>
        <p className={styles.note}>
          {kind === "categories" ? (
            <>
              Default icon in code: <code>{DEFAULT_CATEGORY_ICON}</code>
            </>
          ) : (
            catalogListNote(kind)
          )}
        </p>
        <ShowDeletedToggle value={showDeleted} onChange={onShowDeleted ?? (() => undefined)} />
        <button type="button" className={styles.primary} disabled={addDisabled || !onAdd} onClick={onAdd}>
          {catalogListAddLabel[kind]}
        </button>
      </div>
      {children}
    </div>
  );
}
