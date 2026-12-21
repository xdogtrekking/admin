import { deleteDoc, doc, setDoc } from "firebase/firestore";
import { newCatalogId } from "@/lib/catalog";
import { getFirebaseFirestore } from "@/lib/firebase";
import { bookingTotal } from "./parse";
import type { BookingItem, PendingOfflineWrite } from "./types";

export function newBookingId(): string {
  return newCatalogId();
}

function itemWrite(item: BookingItem): Record<string, string | number> {
  const row: Record<string, string | number> = { qty: item.qty };
  if (item.productId) row.productId = item.productId;
  if (item.comboId) row.comboId = item.comboId;
  if (item.size) row.size = item.size;
  if (item.securityDeposit != null) row.securityDeposit = item.securityDeposit;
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
