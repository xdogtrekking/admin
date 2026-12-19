/**
 * Plural storefront URL patterns from docs features/products.md.
 * Admin uses these for preview labels — website owns routing.
 * Live Next storefront is on Pages; the custom domain still serves the previous site.
 */
export const STOREFRONT_PRODUCTS_BASE = "/products";
export const STOREFRONT_ORIGIN = "https://xdogtrekking.github.io/website";

/** Absolute storefront page for a relative catalogue path. Empty when the path has no slug. */
export function storefrontPageHref(path: string, pageSlug: string): string {
  if (!pageSlug.trim() || !path) return "";
  return `${STOREFRONT_ORIGIN}${path.endsWith("/") ? path : `${path}/`}`;
}

export function storefrontProductsUrl(): string {
  return STOREFRONT_PRODUCTS_BASE;
}

export function storefrontCategoryUrl(categoryPageSlug: string): string {
  return `${STOREFRONT_PRODUCTS_BASE}/categories/${categoryPageSlug}`;
}

export function storefrontTagUrl(tagPageSlug: string): string {
  return `${STOREFRONT_PRODUCTS_BASE}/tags/${tagPageSlug}`;
}

export function storefrontCollectionUrl(collectionPageSlug: string): string {
  return `${STOREFRONT_PRODUCTS_BASE}/collections/${collectionPageSlug}`;
}

export function storefrontProductUrl(productPageSlug: string): string {
  return `${STOREFRONT_PRODUCTS_BASE}/${productPageSlug}`;
}

export function storefrontComboUrl(comboPageSlug: string): string {
  return `${STOREFRONT_PRODUCTS_BASE}/combos/${comboPageSlug}`;
}

export function storefrontSearchUrl(query: string): string {
  const q = query.trim();
  return q ? `${STOREFRONT_PRODUCTS_BASE}/search?q=${encodeURIComponent(q)}` : `${STOREFRONT_PRODUCTS_BASE}/search`;
}
