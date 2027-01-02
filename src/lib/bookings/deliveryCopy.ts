/** Docs `quote-delivery/quote.js` RATE_RS_PER_KM. Display copy only; admin does not quote. */
export const RATE_RS_PER_KM = 15;

/** Km × rate copy for the booking breakdown Delivery & Pickup line. */
export function deliveryPickupKmCopy(km: number, offer: "buy" | "rent"): string {
  const kmText = km.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  const delivery = `Delivery ${kmText} km × ${RATE_RS_PER_KM}₹/km`;
  return offer === "buy" ? delivery : `${delivery} · Pickup ${kmText} km × ${RATE_RS_PER_KM}₹/km`;
}
