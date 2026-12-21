import { deleteDoc, doc, setDoc } from "firebase/firestore";
import { newCatalogId } from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { bookingTotal } from "./parse";
import type { BookingDayPrice, BookingItem, PendingOfflineWrite } from "./types";

export function newBookingId(): string {
  return newCatalogId();
}

function dayPriceWrite(row: BookingDayPrice): Record<string, number> {
  const out: Record<string, number> = { days: row.days, price: row.price };
  if (row.discountedPrice != null) out.discountedPrice = row.discountedPrice;
  return out;
}

function itemWrite(item: BookingItem): Record<string, unknown> {
  const row: Record<string, unknown> = { qty: item.qty };
  if (item.productId) row.productId = item.productId;
  if (item.comboId) row.comboId = item.comboId;
  if (item.size) row.size = item.size;
  if (item.securityDeposit != null) row.securityDeposit = item.securityDeposit;
  if (item.dayPrices && item.dayPrices.length > 0) {
    row.dayPrices = item.dayPrices.map(dayPriceWrite);
  }
  return row;
}

export function pendingOfflineBody(input: PendingOfflineWrite): Record<string, unknown> {
  const now = new Date().toISOString();
  const total = bookingTotal(input);
  return {
    id: input.id,
    type: "offline",
    source: input.source,
    customerId: input.customerId,
    items: input.items.map(itemWrite),
    deliveryDate: input.deliveryDate,
    pickupDate: input.pickupDate,
    days: input.days,
    totalRentalCost: input.totalRentalCost,
    totalDeliveryCost: input.totalDeliveryCost,
    totalPickupCost: input.totalPickupCost,
    totalSecurityDeposit: input.totalSecurityDeposit,
    total,
    status: "pending",
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  };
}

export async function createPendingOffline(input: PendingOfflineWrite): Promise<void> {
  await setDoc(doc(getFirebaseFirestore(), "bookings", input.id), pendingOfflineBody(input));
}

export async function clearCustomerCart(customerId: string, lineIds: string[]): Promise<void> {
  await Promise.all(lineIds.map((lineId) => deleteDoc(doc(getFirebaseFirestore(), "customers", customerId, "cart", lineId))));
}
