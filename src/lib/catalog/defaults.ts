/**
 * Tag chip and category icon defaults — live in app code, not Firestore
 * (docs features/products.md + products-firestore.md).
 * Hex values match docs design/common.css brand tokens.
 */
export const DEFAULT_TAG_BACKGROUND_COLOR = "#ecf6f6"; /* Mist Teal --color-brand-soft */
export const DEFAULT_TAG_TEXT_COLOR = "#131b1c"; /* Deep Slate --color-ink-primary */

/** Default category icon id from the admin icon pack when `categories.icon` is omitted. */
export const DEFAULT_CATEGORY_ICON = "package";

export function tagBackgroundColor(stored?: string | null): string {
  const value = stored?.trim();
  return value || DEFAULT_TAG_BACKGROUND_COLOR;
}

export function tagTextColor(stored?: string | null): string {
  const value = stored?.trim();
  return value || DEFAULT_TAG_TEXT_COLOR;
}

export function categoryIcon(stored?: string | null): string {
  const value = stored?.trim();
  return value || DEFAULT_CATEGORY_ICON;
}
