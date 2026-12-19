import type { DayPrice } from "./types";

export type DayPriceDraft = { days: string; price: string; discountedPrice: string };

/** Default rental windows for a new combo. The 1-day price is required on save. */
export const DEFAULT_DAY_WINDOWS: DayPrice[] = [
  { days: 1, price: 0 },
  { days: 2, price: 0 },
  { days: 3, price: 0 },
  { days: 4, price: 0 },
  { days: 10, price: 0 },
];

function draftFrom(row: DayPrice): DayPriceDraft {
  return {
    days: String(row.days),
    price: String(row.price || ""),
    discountedPrice: row.discountedPrice != null ? String(row.discountedPrice) : "",
  };
}

/** Stored rows, or the default windows. A missing 1-day row is shown with an empty price. */
export function dayPriceDrafts(rows: DayPrice[] | undefined): DayPriceDraft[] {
  const source = rows && rows.length > 0 ? rows : DEFAULT_DAY_WINDOWS;
  const drafts = source.map(draftFrom);
  if (!drafts.some((row) => Number(row.days) === 1)) {
    drafts.unshift({ days: "1", price: "", discountedPrice: "" });
  }
  return drafts;
}

/** Product offered lengths are the stored price rows. A new product starts with the required 1-day row only. */
export function productDayPriceDrafts(rows: DayPrice[] | undefined): DayPriceDraft[] {
  const drafts = (rows ?? []).map(draftFrom);
  if (!drafts.some((row) => Number(row.days) === 1)) {
    drafts.unshift({ days: "1", price: "", discountedPrice: "" });
  }
  return drafts;
}

/** True when no 1-day row has a price typed in. Empty must not save as 0. */
export function missingOneDayPrice(rows: DayPriceDraft[]): boolean {
  return !rows.some((row) => Number(row.days) === 1 && row.price.trim() !== "");
}
