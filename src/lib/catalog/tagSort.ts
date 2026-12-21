import type { TagDoc } from "./types";

export function tagSortOrder(tag: TagDoc): number | undefined {
  return typeof tag.sortOrder === "number" && Number.isInteger(tag.sortOrder) ? tag.sortOrder : undefined;
}

/** Lower `sortOrder` first. Tags with no `sortOrder` sort last. */
export function compareTagsBySortOrder(a: TagDoc, b: TagDoc): number {
  const aOrder = tagSortOrder(a);
  const bOrder = tagSortOrder(b);
  if (aOrder === undefined && bOrder === undefined) return a.name.localeCompare(b.name);
  if (aOrder === undefined) return 1;
  if (bOrder === undefined) return -1;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.name.localeCompare(b.name);
}

/** Next integer after the current max. 0 when no tag has `sortOrder`. */
export function nextTagSortOrder(tags: TagDoc[]): number {
  let max = -1;
  for (const tag of tags) {
    const order = tagSortOrder(tag);
    if (order !== undefined) max = Math.max(max, order);
  }
  return max + 1;
}

/**
 * Writes for swapping two neighbour tags.
 * `upper` is the earlier list row; `lower` is the later one.
 * After the swap, `lower` takes `upper`'s place.
 * Both missing: assign `max+1` to `lower` and `max+2` to `upper`.
 * `undefined` means delete `sortOrder`.
 */
export function neighborSwapSortOrders(
  upper: TagDoc,
  lower: TagDoc,
  all: TagDoc[],
): { upper: number | undefined; lower: number | undefined } {
  const upperOrder = tagSortOrder(upper);
  const lowerOrder = tagSortOrder(lower);
  if (upperOrder === undefined && lowerOrder === undefined) {
    const next = nextTagSortOrder(all);
    return { upper: next + 1, lower: next };
  }
  return { upper: lowerOrder, lower: upperOrder };
}
