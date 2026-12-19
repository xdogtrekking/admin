import { DEFAULT_CATEGORY_ICON, isCategoryIconId } from "./defaults";

const hexPattern = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

/** Accepts #RGB or #RRGGBB. Empty string means “use code default” (omit from Firestore). */
export function normalizeHexColor(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!hexPattern.test(trimmed)) {
    return { ok: false, error: "Use a hex colour like #0e6f73 or #ecf." };
  }
  if (trimmed.length === 4) {
    const r = trimmed[1]!;
    const g = trimmed[2]!;
    const b = trimmed[3]!;
    return { ok: true, value: `#${r}${r}${g}${g}${b}${b}`.toLowerCase() };
  }
  return { ok: true, value: trimmed.toLowerCase() };
}

/** Category icon identifier from the picker. Empty or the code default is omitted in Firestore. */
export function normalizeCategoryIcon(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === DEFAULT_CATEGORY_ICON) return { ok: true, value: null };
  if (isCategoryIconId(trimmed)) return { ok: true, value: trimmed };
  return { ok: false, error: "Choose package, shop, truck, or calendar." };
}
