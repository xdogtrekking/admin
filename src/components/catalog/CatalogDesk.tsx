"use client";

import { useStaffGate } from "@/components/StaffShell";
import { CategoriesPanel } from "./categories/CategoriesPanel";
import { CollectionsPanel } from "./collections/CollectionsPanel";
import { CombosPanel } from "./combos/CombosPanel";
import { ProductsPanel } from "./products/ProductsPanel";
import { TagsPanel } from "./tags/TagsPanel";
import { CatalogNav, CatalogNavMain, CatalogNavShell, type DeskTab } from "./CatalogNav";
import { CatalogListHold } from "./shared/CatalogListHold";

export function CatalogDesk({ tab }: { tab: DeskTab }) {
  const gate = useStaffGate();
  const waiting = gate !== "ready";

  return (
    <CatalogNavShell pending={waiting}>
      <CatalogNav tab={tab} />
      <CatalogNavMain>
        {waiting ? <CatalogListHold kind={tab} /> : null}
        {!waiting && tab === "products" ? <ProductsPanel /> : null}
        {!waiting && tab === "categories" ? <CategoriesPanel /> : null}
        {!waiting && tab === "tags" ? <TagsPanel /> : null}
        {!waiting && tab === "combos" ? <CombosPanel /> : null}
        {!waiting && tab === "collections" ? <CollectionsPanel /> : null}
      </CatalogNavMain>
    </CatalogNavShell>
  );
}
