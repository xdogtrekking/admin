"use client";

import { CatalogListFrame } from "./CatalogListFrame";
import { CatalogListHold, type CatalogListKind } from "./CatalogListHold";

/** List shimmer in the same frame as the loaded catalogue list. */
export function CatalogListPending({ kind }: { kind: CatalogListKind }) {
  return (
    <CatalogListFrame kind={kind} addDisabled>
      <CatalogListHold kind={kind} />
    </CatalogListFrame>
  );
}
