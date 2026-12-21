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

/**
 * Exact window uses that payable total.
 * Between windows uses the nearest stored window strictly below: payable/days × requested days.
 * Longer than the largest window uses that window’s total plus extra days at its per-day rate.
 * Shorter than every stored window has no price.
 */
export function rentalAmountForDays(rows: DayPriceInput[], days: number): number | null {
  if (rows.length === 0 || days < 1) return null;
  const sorted = [...rows].sort((a, b) => a.days - b.days);
  const exact = sorted.find((row) => row.days === days);
  if (exact) return payableForDay(exact);
  const top = sorted[sorted.length - 1];
  if (days > top.days) {
    const topPayable = payableForDay(top);
    return topPayable + (days - top.days) * (topPayable / top.days);
  }
  let floor: DayPriceInput | null = null;
  for (const row of sorted) {
    if (row.days < days) floor = row;
  }
  if (!floor || floor.days < 1) return null;
  return (payableForDay(floor) / floor.days) * days;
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
