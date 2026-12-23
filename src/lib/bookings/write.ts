import { deleteDoc, doc, setDoc, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { catalogImageExtension, isCatalogImageFile, newCatalogId } from "@/lib/catalog";
import { getFirebaseFirestore, getFirebaseStorage } from "@/lib/firebase";
import { bookingInvoicePath } from "./invoice";
import { bookingTotalPrices } from "./parse";
import type {
  BookingDayPrice,
  BookingDoc,
  BookingItem,
  OfflinePaymentMethod,
  PendingOfflineWrite,
} from "./types";

export function newBookingId(): string {
  return newCatalogId();
}

export function newAuditId(): string {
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
  return {
    id: input.id,
    type: "offline",
    source: input.source,
    customerId: input.customerId,
    items: input.items.map(itemWrite),
    deliveryDate: input.deliveryDate,
    pickupDate: input.pickupDate,
    days: input.days,
    totalPrices: bookingTotalPrices(input.totalPrices),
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

const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;

export function evidencePhotoError(file: File | null): string | null {
  if (!file) return "Attach a payment screenshot.";
  if (!isCatalogImageFile(file)) return "Payment screenshot must be a photo.";
  if (file.size >= MAX_EVIDENCE_BYTES) return "Payment screenshot must be under 5 MB.";
  return null;
}

function auditPath(bookingId: string, auditId: string) {
  return doc(getFirebaseFirestore(), "bookings", bookingId, "audits", auditId);
}

function evidenceBody(input: {
  id: string;
  recordedBy: string;
  at: string;
  notes?: string;
  assetUrl: string;
}): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: input.id,
    eventType: "others",
    audience: ["customer", "admin"],
    customerId: input.recordedBy,
    at: input.at,
    assets: [{ type: "photo", url: input.assetUrl }],
  };
  if (input.notes) row.notes = input.notes;
  return row;
}

function confirmedBody(input: { id: string; recordedBy: string; at: string }): Record<string, unknown> {
  return {
    id: input.id,
    eventType: "confirmed",
    audience: ["customer", "admin"],
    customerId: input.recordedBy,
    at: input.at,
    notes: "in-store confirm",
  };
}

export type ConfirmOfflineWrite = {
  booking: BookingDoc;
  recordedBy: string;
  method: OfflinePaymentMethod;
  photo: File;
  notes?: string;
  externalId?: string;
};

/** Evidence audit (txn-photo), then status confirmed with one payment, then a confirmed audit. */
export async function confirmOfflineBooking(input: ConfirmOfflineWrite): Promise<void> {
  const booking = input.booking;
  if (booking.type !== "offline" || booking.status !== "pending") {
    throw new Error("Only a pending offline booking can be confirmed here.");
  }
  const photoError = evidencePhotoError(input.photo);
  if (photoError) throw new Error(photoError);
  const at = new Date().toISOString();
  const notes = input.notes?.trim().slice(0, 3999) || undefined;
  const externalId = input.externalId?.trim().slice(0, 3999) || undefined;
  const evidenceId = newAuditId();
  const confirmedId = newAuditId();
  const ext = catalogImageExtension(input.photo);
  const assetPath = `bookings/${booking.id}/audits/${evidenceId}/photo.${ext}`;
  const storage = getFirebaseStorage();
  await uploadBytes(ref(storage, assetPath), input.photo, { contentType: input.photo.type || "image/jpeg" });
  const firestore = getFirebaseFirestore();
  await setDoc(
    auditPath(booking.id, evidenceId),
    evidenceBody({
      id: evidenceId,
      recordedBy: input.recordedBy,
      at,
      notes,
      assetUrl: assetPath,
    }),
  );
  const payment: Record<string, unknown> = {
    method: input.method,
    amount: booking.totalPrices.amount,
    recordedBy: input.recordedBy,
    recordedAt: at,
    auditId: evidenceId,
  };
  if (externalId) payment.externalId = externalId;
  await updateDoc(doc(firestore, "bookings", booking.id), {
    status: "confirmed",
    payment,
    updatedAt: at,
  });
  await setDoc(auditPath(booking.id, confirmedId), confirmedBody({ id: confirmedId, recordedBy: input.recordedBy, at }));
}

export async function uploadOfflineInvoice(bookingId: string, pdf: Uint8Array): Promise<void> {
  const path = bookingInvoicePath(bookingId);
  await uploadBytes(ref(getFirebaseStorage(), path), pdf, { contentType: "application/pdf" });
}

export async function invoiceDownloadUrl(bookingId: string): Promise<string | null> {
  try {
    return await getDownloadURL(ref(getFirebaseStorage(), bookingInvoicePath(bookingId)));
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
    if (code.includes("object-not-found") || code.includes("storage/object-not-found")) return null;
    throw error;
  }
}
