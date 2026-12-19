"use client";

import { useStaffGate } from "@/components/StaffShell";
import { Shimmer } from "@/components/Shimmer";
import { CategoriesPanel } from "./categories/CategoriesPanel";
import { CollectionsPanel } from "./collections/CollectionsPanel";
import { CombosPanel } from "./combos/CombosPanel";
import { ProductsPanel } from "./products/ProductsPanel";
import { TagsPanel } from "./tags/TagsPanel";
import { CatalogNav, CatalogNavMain, CatalogNavShell, type DeskTab } from "./CatalogNav";

export function CatalogDesk({ tab }: { tab: DeskTab }) {
  const gate = useStaffGate();
  const pending = gate === "pending";

  if (pending) {
    return (
      <CatalogNavShell pending>
        <CatalogNav tab={tab} pending />
        <CatalogNavMain>
          <Shimmer width="100%" />
          <Shimmer width="100%" />
        </CatalogNavMain>
      </CatalogNavShell>
    );
  }

  return (
    <CatalogNavShell>
      <CatalogNav tab={tab} pending={false} />
      <CatalogNavMain>
        {tab === "products" ? <ProductsPanel /> : null}
        {tab === "categories" ? <CategoriesPanel /> : null}
        {tab === "tags" ? <TagsPanel /> : null}
        {tab === "combos" ? <CombosPanel /> : null}
        {tab === "collections" ? <CollectionsPanel /> : null}
      </CatalogNavMain>
    </CatalogNavShell>
  );
}
