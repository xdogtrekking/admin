function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Size options from a product `attributes` row named Size. Combos have no size. */
export function sizesFromAttributes(attributes: unknown): string[] {
  if (!Array.isArray(attributes)) return [];
  const rows = attributes.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
  const size = rows.find((item) => text(item.name).toLowerCase() === "size");
  const values = size?.values;
  if (!Array.isArray(values)) return [];
  return values.filter((value): value is string => typeof value === "string" && value.trim().length > 0);
}
