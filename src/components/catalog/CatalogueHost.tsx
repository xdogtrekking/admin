"use client";

import { useStaffGate } from "@/components/StaffShell";
import { ShimmerBlock } from "@/components/Shimmer";
import { useAppPath } from "@/lib/appPath";
import { catalogFormTitle, readCatalogRoute } from "@/lib/catalog/routes";
import { CategoriesPanel } from "./categories/CategoriesPanel";
import { CatalogFormDesk } from "./CatalogFormDesk";
import { CollectionsPanel } from "./collections/CollectionsPanel";
import { CombosPanel } from "./combos/CombosPanel";
import { ProductsPanel } from "./products/ProductsPanel";
import { CatalogFormHold } from "./shared/CatalogFormHold";
import { CatalogListPending } from "./shared/CatalogListPending";
import { TagsPanel } from "./tags/TagsPanel";

/** One catalogue surface. The URL chooses the list or the create/edit form. */
export function CatalogueHost() {
  const path = useAppPath();
  const route = readCatalogRoute(path);
  const gate = useStaffGate();

  if (!route) return null;
  if (gate !== "ready") {
    return route.mode === "list" ? <CatalogListPending kind={route.kind} /> : <CatalogFormHold title={catalogFormTitle(route)} />;
  }
  if (route.mode !== "list") return <CatalogFormDesk route={route} />;
  if (route.kind === "products") return <ProductsPanel />;
  if (route.kind === "categories") return <CategoriesPanel />;
  if (route.kind === "tags") return <TagsPanel />;
  if (route.kind === "combos") return <CombosPanel />;
  if (route.kind === "collections") return <CollectionsPanel />;
  return <ShimmerBlock />;
}
