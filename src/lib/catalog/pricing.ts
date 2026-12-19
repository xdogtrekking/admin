export type DayPriceInput = {
  days: number;
  price: number;
  discountedPrice?: number | null;
};

/** Payable = discountedPrice when set, else price (products-firestore.md). */
export function payableForDay(row: DayPriceInput): number {
  if (row.discountedPrice != null && Number.isFinite(row.discountedPrice)) {
    return row.discountedPrice;
  }
  return row.price;
}

/** Denormalized min payable over dayPrices rows. */
export function computeSortPrice(dayPrices: DayPriceInput[]): number {
  if (dayPrices.length === 0) return 0;
  let min = Infinity;
  for (const row of dayPrices) {
    const payable = payableForDay(row);
    if (payable < min) min = payable;
  }
  return Number.isFinite(min) ? min : 0;
}
