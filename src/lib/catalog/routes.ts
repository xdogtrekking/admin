import { openAppPath } from "@/lib/appPath";
import { isCatalogId } from "./ids";

export type CatalogKind = "products" | "categories" | "tags" | "combos" | "collections";

export const catalogKinds: CatalogKind[] = ["products", "categories", "tags", "combos", "collections"];

const listPath: Record<CatalogKind, string> = {
  products: "/products/",
  categories: "/categories/",
  tags: "/tags/",
  combos: "/combos/",
  collections: "/collections/",
};

const singular: Record<CatalogKind, string> = {
  products: "product",
  categories: "category",
  tags: "tag",
  combos: "combo",
  collections: "collection",
};

const kindBySingular: Record<string, CatalogKind> = {
  product: "products",
  category: "categories",
  tag: "tags",
  combo: "combos",
  collection: "collections",
};

export const catalogTitles: Record<CatalogKind, string> = {
  products: "Products",
  categories: "Categories",
  tags: "Tags",
  combos: "Combos",
  collections: "Collections",
};

export type CatalogRoute =
  | { kind: CatalogKind; mode: "list" }
  | { kind: CatalogKind; mode: "new" }
  | { kind: CatalogKind; mode: "edit"; id: string };

export function catalogListPath(kind: CatalogKind): string {
  return listPath[kind];
}

export function catalogCreatePath(kind: CatalogKind): string {
  return `/${singular[kind]}/new/`;
}

export function catalogEditPath(kind: CatalogKind, id: string): string {
  return `/${singular[kind]}/${encodeURIComponent(id)}/edit/`;
}

export function readCatalogRoute(pathname: string): CatalogRoute | null {
  let path = pathname.split("?")[0] ?? pathname;
  if (path === "/admin" || path.startsWith("/admin/")) path = path.slice("/admin".length) || "/";
  if (path.length > 1) path = path.replace(/\/+$/, "");
  for (const kind of catalogKinds) {
    if (path === listPath[kind].replace(/\/+$/, "")) return { kind, mode: "list" };
  }
  const parts = path.split("/").filter(Boolean);
  const kind = parts[0] ? kindBySingular[parts[0]] : undefined;
  if (!kind) return null;
  if (parts.length === 2 && parts[1] === "new") return { kind, mode: "new" };
  if (parts.length === 3 && parts[2] === "edit" && parts[1] && isCatalogId(parts[1])) {
    return { kind, mode: "edit", id: parts[1] };
  }
  return null;
}

export function openCatalogList(kind: CatalogKind) {
  openAppPath(catalogListPath(kind));
}

export function openCatalogCreate(kind: CatalogKind) {
  openAppPath(catalogCreatePath(kind));
}

export function openCatalogEdit(kind: CatalogKind, id: string) {
  openAppPath(catalogEditPath(kind, id));
}

export function catalogFormTitle(route: Exclude<CatalogRoute, { mode: "list" }>): string {
  const noun =
    route.kind === "products"
      ? "product"
      : route.kind === "categories"
        ? "category"
        : route.kind === "tags"
          ? "tag"
          : route.kind === "combos"
            ? "combo"
            : "Collections";
  if (route.kind === "collections") return route.mode === "new" ? "Add Collections" : "Edit Collections";
  return route.mode === "new" ? `Add ${noun}` : `Edit ${noun}`;
}
