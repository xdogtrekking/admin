/**
 * Plural storefront URL patterns from docs features/products.md.
 * Admin uses these for preview labels — website owns routing.
 */
export const STOREFRONT_PRODUCTS_BASE = "/products";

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

export function storefrontBundleUrl(bundlePageSlug: string): string {
  return `${STOREFRONT_PRODUCTS_BASE}/bundles/${bundlePageSlug}`;
}

export function storefrontSearchUrl(query: string): string {
  const q = query.trim();
  return q ? `${STOREFRONT_PRODUCTS_BASE}/search?q=${encodeURIComponent(q)}` : `${STOREFRONT_PRODUCTS_BASE}/search`;
}
