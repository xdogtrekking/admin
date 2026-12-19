/**
 * Reserved product pageSlug words — from docs features/products.md and
 * features/products-firestore.md (Website URL patterns). Caller rejects at create/edit.
 */
export const RESERVED_PRODUCT_PAGE_SLUGS = [
  "category",
  "categories",
  "tag",
  "tags",
  "collection",
  "collections",
  "slug",
  "slugs",
  "bundle",
  "bundles",
  "search",
  "products",
] as const;

export type ReservedProductPageSlug = (typeof RESERVED_PRODUCT_PAGE_SLUGS)[number];

const reservedSet = new Set<string>(RESERVED_PRODUCT_PAGE_SLUGS);

/** Lowercase kebab segment for public paths under /products/… */
export function slugifyPageSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function isReservedProductPageSlug(pageSlug: string): boolean {
  return reservedSet.has(pageSlug.trim().toLowerCase());
}

export function validateProductPageSlug(raw: string): { ok: true; pageSlug: string } | { ok: false; error: string } {
  const pageSlug = slugifyPageSlug(raw);
  if (!pageSlug) return { ok: false, error: "Page slug is required." };
  if (isReservedProductPageSlug(pageSlug)) {
    return {
      ok: false,
      error: `“${pageSlug}” is reserved for storefront routes under /products/.`,
    };
  }
  return { ok: true, pageSlug };
}

export function validateTaxonomyPageSlug(raw: string): { ok: true; pageSlug: string } | { ok: false; error: string } {
  const pageSlug = slugifyPageSlug(raw);
  if (!pageSlug) return { ok: false, error: "Page slug is required." };
  return { ok: true, pageSlug };
}
