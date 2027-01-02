import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { catalogImageExtension, isCatalogImageFile, newCatalogId } from "@/lib/catalog";
import { rememberCustomerSnap } from "@/lib/customers/displayCache";
import { getFirebaseFirestore, getFirebaseFunctions, getFirebaseStorage } from "@/lib/firebase";
import { bookingInvoicePath, invoiceRefundFromBooking, latLngFrom, mapsGoogleUrl, offlineInvoicePdf, type InvoiceRefund } from "./invoice";
import { bookingHoursRangeLabel, bookingTime, isBookingTime } from "./dates";
import { deliveryForHandover, isBookingHandover, pickupForHandover } from "./handover";
import { bookingTotalPrices, buyTotalPrices, parseMoneyInput } from "./parse";
import { isBuyBooking, type AuditEventType, type BookingDayPrice, type BookingDoc, type BookingItem, type BookingStatus, type OfflinePaymentMethod, type PendingOfflineWrite, type RefundChoice } from "./types";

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
  const row: Record<string, unknown> = { qty: item.qty, offer: item.offer };
  if (item.productId) row.productId = item.productId;
  if (item.comboId) row.comboId = item.comboId;
  if (item.size) row.size = item.size;
  if (item.offer === "rent") {
    if (item.securityDeposit != null) row.securityDeposit = item.securityDeposit;
    if (item.securityOverride != null) row.securityOverride = item.securityOverride;
    if (item.dayPrices && item.dayPrices.length > 0) {
      row.dayPrices = item.dayPrices.map(dayPriceWrite);
    }
  }
  return row;
}

export function pendingOfflineBody(input: PendingOfflineWrite): Record<string, unknown> {
  const now = new Date().toISOString();
  const base: Record<string, unknown> = {
    id: input.id,
    type: "offline",
    source: input.source,
    handover: input.handover,
    offer: input.offer,
    customerId: input.customerId,
    items: input.items.map(itemWrite),
    deliveryDate: input.deliveryDate,
    status: "pending",
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  };
  if (input.offer === "buy") {
    return {
      ...base,
      totalPrices: buyTotalPrices({
        sale: input.totalPrices.sale,
        delivery: deliveryForHandover(input.handover, input.totalPrices.delivery),
      }),
    };
  }
  return {
    ...base,
    pickupDate: input.pickupDate,
    days: input.days,
    totalPrices: bookingTotalPrices({
      rental: input.totalPrices.rental,
      delivery: deliveryForHandover(input.handover, input.totalPrices.delivery),
      pickup: pickupForHandover(input.handover, input.totalPrices.pickup),
      security: input.totalPrices.security,
    }),
  };
}

export async function createPendingOffline(input: PendingOfflineWrite): Promise<void> {
  if (!isBookingHandover(input.handover)) {
    throw new Error("Choose Home delivery or Store Pickup.");
  }
  if (!isBookingTime(bookingTime(input.deliveryDate))) {
    throw new Error(`Choose delivery time from ${bookingHoursRangeLabel()}.`);
  }
  if (input.offer === "rent" && !isBookingTime(bookingTime(input.pickupDate))) {
    throw new Error(`Choose delivery and pickup times from ${bookingHoursRangeLabel()}.`);
  }
  if (input.items.some((item) => item.offer !== input.offer)) {
    throw new Error("Every line must match the booking offer.");
  }
  await setDoc(doc(getFirebaseFirestore(), "bookings", input.id), pendingOfflineBody(input));
  await writeStatusAudit({
    bookingId: input.id,
    eventType: "pending",
    recordedBy: input.createdBy,
  });
}

export async function clearCustomerCart(customerId: string, lineIds: string[]): Promise<void> {
  await Promise.all(lineIds.map((lineId) => deleteDoc(doc(getFirebaseFirestore(), "customers", customerId, "cart", lineId))));
}

/** Confirm-clear is UI-only. Only `source=cart` clears, and only after confirmed. */
export async function clearCartAfterConfirm(booking: BookingDoc): Promise<void> {
  if (booking.source !== "cart") return;
  const snap = await getDocs(collection(getFirebaseFirestore(), "customers", booking.customerId, "cart"));
  await clearCustomerCart(
    booking.customerId,
    snap.docs.map((row) => row.id),
  );
}

const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const MAX_AUDIT_PHOTOS = 5;

export function evidencePhotoError(file: File | null): string | null {
  if (!file) return "Attach an asset.";
  if (!isCatalogImageFile(file)) return "Asset must be a photo.";
  if (file.size >= MAX_EVIDENCE_BYTES) return "Asset must be under 5 MB.";
  return null;
}

function auditPath(bookingId: string, auditId: string) {
  return doc(getFirebaseFirestore(), "bookings", bookingId, "audits", auditId);
}

function confirmedBody(input: {
  id: string;
  recordedBy: string;
  at: string;
  customerNotes?: string;
  internalNotes?: string;
  assets?: Array<{ type: "photo"; url: string }>;
}): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: input.id,
    eventType: "confirmed",
    audience: ["customer", "admin"],
    customerId: input.recordedBy,
    at: input.at,
  };
  putAuditNotes(row, input.customerNotes, input.internalNotes);
  if (input.assets && input.assets.length > 0) row.assets = input.assets;
  return row;
}

function clipNote(value: string | undefined): string | undefined {
  const text = value?.trim().slice(0, 3999);
  return text || undefined;
}

function putAuditNotes(row: Record<string, unknown>, customerNotes?: string, internalNotes?: string) {
  const customer = clipNote(customerNotes);
  const internal = clipNote(internalNotes);
  if (customer) row.customerNotes = customer;
  if (internal) row.internalNotes = internal;
}

export type ConfirmOfflineWrite = {
  booking: BookingDoc;
  recordedBy: string;
  method?: OfflinePaymentMethod;
  photo?: File | null;
  photos?: File[];
  customerNotes?: string;
  internalNotes?: string;
};

function methodFromNotes(notes: string | undefined, fallback: OfflinePaymentMethod = "upi"): OfflinePaymentMethod {
  const key = (notes ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (key === "upi" || key === "offline" || key === "credit_card" || key === "debit_card") return key;
  return fallback;
}

/** Staff set delivery, pickup, and security while the booking is still requested or pending. Sale and rental stay locked. */
export async function savePreConfirmQuote(input: {
  booking: BookingDoc;
  deliveryDate: string;
  pickupDate?: string;
  days?: number;
  delivery: number;
  pickup?: number;
  security?: number;
}): Promise<BookingDoc> {
  if (input.booking.status !== "requested" && input.booking.status !== "pending") {
    throw new Error("Set delivery before confirm.");
  }
  if (!Number.isFinite(input.delivery) || input.delivery < 0) {
    throw new Error("Delivery must be zero or more.");
  }
  if (!isBookingTime(bookingTime(input.deliveryDate))) {
    throw new Error(`Choose delivery time from ${bookingHoursRangeLabel()}.`);
  }
  if (isBuyBooking(input.booking)) {
    const totalPrices = buyTotalPrices({
      sale: input.booking.totalPrices.sale,
      delivery: deliveryForHandover(input.booking.handover, input.delivery),
    });
    await patchBooking(input.booking.id, {
      deliveryDate: input.deliveryDate,
      totalPrices,
    });
    return {
      ...input.booking,
      deliveryDate: input.deliveryDate,
      totalPrices,
      updatedAt: new Date().toISOString(),
    };
  }
  const days = input.days ?? 0;
  const pickupDate = input.pickupDate ?? "";
  const pickup = input.pickup ?? 0;
  if (!Number.isInteger(days) || days < 1) {
    throw new Error("Days must be a whole number of at least 1.");
  }
  if (!Number.isFinite(pickup) || pickup < 0) {
    throw new Error("Pickup must be zero or more.");
  }
  const security = input.security ?? input.booking.totalPrices.security;
  if (!Number.isFinite(security) || security < 0) {
    throw new Error("Security must be zero or more.");
  }
  if (!isBookingTime(bookingTime(pickupDate))) {
    throw new Error(`Choose delivery and pickup times from ${bookingHoursRangeLabel()}.`);
  }
  const totalPrices = bookingTotalPrices({
    rental: input.booking.totalPrices.rental,
    delivery: deliveryForHandover(input.booking.handover, input.delivery),
    pickup: pickupForHandover(input.booking.handover, pickup),
    security,
  });
  await patchBooking(input.booking.id, {
    deliveryDate: input.deliveryDate,
    pickupDate,
    days,
    totalPrices,
  });
  return {
    ...input.booking,
    deliveryDate: input.deliveryDate,
    pickupDate,
    days,
    totalPrices,
    updatedAt: new Date().toISOString(),
  };
}

function evidenceContentType(file: File): string {
  const ext = catalogImageExtension(file);
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}

function textField(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function confirmInvoicePdf(booking: BookingDoc, billedAt: string, refund?: InvoiceRefund): Promise<Uint8Array> {
  const firestore = getFirebaseFirestore();
  const customerSnap = await getDoc(doc(firestore, "customers", booking.customerId));
  rememberCustomerSnap(customerSnap);
  const customer = customerSnap.exists() ? (customerSnap.data() as Record<string, unknown>) : {};
  const pin = latLngFrom(customer.location);
  const lineNames: Record<string, string> = {};
  const lineGst: Record<string, number | null> = {};
  await Promise.all(
    booking.items.map(async (item) => {
      const catalogId = item.comboId || item.productId || "";
      if (!catalogId || lineNames[catalogId]) return;
      const snap = await getDoc(doc(firestore, item.comboId ? "combos" : "products", catalogId));
      const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
      const name = textField(data.name);
      const gst = data.gst;
      lineNames[catalogId] = name || catalogId;
      lineGst[catalogId] = typeof gst === "number" && Number.isInteger(gst) ? gst : null;
    }),
  );
  return offlineInvoicePdf({
    booking,
    billedAt,
    billingName: textField(customer.billingName),
    phone: textField(customer.phone),
    alternatePhone: textField(customer.alternatePhone),
    email: textField(customer.email),
    address: textField(customer.address),
    mapUrl: pin ? mapsGoogleUrl(pin) : "",
    lineNames,
    lineGst,
    refund,
  });
}

/** Overwrite bookings/{id}/invoice.pdf from the live customer, including completed refund details. */
export async function regenerateBookingInvoice(booking: BookingDoc, refund?: InvoiceRefund): Promise<void> {
  const billedAt = booking.payment?.recordedAt || booking.updatedAt;
  const pdf = await confirmInvoicePdf(booking, billedAt, refund ?? invoiceRefundFromBooking(booking));
  await uploadOfflineInvoice(booking.id, pdf);
  await saveBookingInvoice(booking.id);
}

/** Photos, invoice.pdf, then one confirm write with payment and invoice path, then a confirmed audit. */
export async function confirmOfflineBooking(input: ConfirmOfflineWrite): Promise<void> {
  const booking = input.booking;
  if (booking.status !== "pending") {
    throw new Error("Only a pending booking can be confirmed here.");
  }
  const photos = [...(input.photos ?? []), ...(input.photo ? [input.photo] : [])].slice(0, MAX_AUDIT_PHOTOS);
  const customerNotes = clipNote(input.customerNotes);
  const internalNotes = clipNote(input.internalNotes);
  const confirmedId = newAuditId();
  const firestore = getFirebaseFirestore();
  const assets = photos.length > 0 ? await uploadAuditPhotos(booking.id, confirmedId, photos) : undefined;
  const at = new Date().toISOString();
  const payment: Record<string, unknown> = {
    method: input.method ?? (booking.type === "online" ? "online" : methodFromNotes(customerNotes ?? internalNotes)),
    amount: booking.totalPrices.amount,
    recordedBy: input.recordedBy,
    recordedAt: at,
  };
  if (assets && assets.length > 0) payment.auditId = confirmedId;
  const pdf = await confirmInvoicePdf(booking, at);
  await uploadOfflineInvoice(booking.id, pdf);
  await updateDoc(doc(firestore, "bookings", booking.id), {
    status: "confirmed",
    payment,
    invoice: bookingInvoicePath(booking.id),
    updatedAt: at,
  });
  await setDoc(
    auditPath(booking.id, confirmedId),
    confirmedBody({
      id: confirmedId,
      recordedBy: input.recordedBy,
      at: new Date().toISOString(),
      customerNotes,
      internalNotes,
      assets,
    }),
  );
  try {
    await clearCartAfterConfirm(booking);
  } catch {
    /* Booking is confirmed. Confirm-clear is UI-only. */
  }
}

async function uploadAuditPhotos(bookingId: string, auditId: string, photos: File[]): Promise<Array<{ type: "photo"; url: string }>> {
  const storage = getFirebaseStorage();
  const assets: Array<{ type: "photo"; url: string }> = [];
  for (const [index, photo] of photos.slice(0, MAX_AUDIT_PHOTOS).entries()) {
    const photoError = evidencePhotoError(photo);
    if (photoError && photoError !== "Attach an asset.") throw new Error(photoError);
    const ext = catalogImageExtension(photo);
    const assetPath = `bookings/${bookingId}/audits/${auditId}/photo-${index + 1}.${ext}`;
    await uploadBytes(ref(storage, assetPath), photo, { contentType: evidenceContentType(photo) });
    assets.push({ type: "photo", url: assetPath });
  }
  return assets;
}

function statusAuditBody(input: {
  id: string;
  eventType: AuditEventType;
  recordedBy: string;
  at: string;
  customerNotes?: string;
  internalNotes?: string;
  assets?: Array<{ type: "photo"; url: string }>;
  refundType?: RefundChoice;
  refundAmount?: number;
}): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: input.id,
    eventType: input.eventType,
    audience: ["customer", "admin"],
    customerId: input.recordedBy,
    at: input.at,
  };
  putAuditNotes(row, input.customerNotes, input.internalNotes);
  if (input.assets && input.assets.length > 0) row.assets = input.assets;
  if (input.refundType) {
    row.refundType = input.refundType;
    if (input.refundType !== "none" && input.refundAmount != null) row.refundAmount = input.refundAmount;
  }
  return row;
}

async function writeStatusAudit(input: {
  bookingId: string;
  eventType: AuditEventType;
  recordedBy: string;
  customerNotes?: string;
  internalNotes?: string;
  photos?: File[];
  refundType?: RefundChoice;
  refundAmount?: number;
}): Promise<string> {
  const id = newAuditId();
  const at = new Date().toISOString();
  const assets = input.photos && input.photos.length > 0 ? await uploadAuditPhotos(input.bookingId, id, input.photos) : undefined;
  await setDoc(
    auditPath(input.bookingId, id),
    statusAuditBody({
      id,
      eventType: input.eventType,
      recordedBy: input.recordedBy,
      at,
      customerNotes: input.customerNotes,
      internalNotes: input.internalNotes,
      assets,
      refundType: input.refundType,
      refundAmount: input.refundAmount,
    }),
  );
  return id;
}

async function patchBooking(bookingId: string, patch: Record<string, unknown>): Promise<void> {
  await updateDoc(doc(getFirebaseFirestore(), "bookings", bookingId), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export type DeliveryPerson = {
  name: string;
  phone: string;
  alternate: string;
};

function deliveryNotes(person: DeliveryPerson, assetTags: string, extra?: string): string {
  const tags = assetTags.trim();
  const lines = [
    "delivered",
    `delivery person ${person.name.trim()} · ${person.phone.trim()}${person.alternate.trim() ? ` · alt ${person.alternate.trim()}` : ""}`,
    tags ? `asset tags ${tags}` : "",
    extra?.trim() || "",
  ].filter(Boolean);
  return lines.join(". ").slice(0, 3999);
}

export async function markOfflineDelivered(input: {
  booking: BookingDoc;
  recordedBy: string;
  person: DeliveryPerson;
  assetTags: string;
  customerNotes?: string;
  internalNotes?: string;
  photos?: File[];
  override?: boolean;
}): Promise<void> {
  if (!input.override && input.booking.status !== "confirmed") {
    throw new Error("Mark delivered from confirmed, or use an admin override.");
  }
  if (isBuyBooking(input.booking) && input.override && input.booking.status !== "confirmed") {
    throw new Error("A buy booking overrides to delivered from confirmed.");
  }
  if (!isBuyBooking(input.booking) && input.override && input.booking.status !== "confirmed" && input.booking.status !== "returned") {
    throw new Error("Override to delivered from confirmed or returned.");
  }
  const internalNotes =
    input.person.name.trim() || input.person.phone.trim() || input.assetTags.trim()
      ? deliveryNotes(input.person, input.assetTags, input.internalNotes)
      : input.internalNotes?.trim() || undefined;
  await patchBooking(input.booking.id, { status: "delivered" satisfies BookingStatus });
  await writeStatusAudit({
    bookingId: input.booking.id,
    eventType: "delivered",
    recordedBy: input.recordedBy,
    customerNotes: input.customerNotes,
    internalNotes,
    photos: input.photos,
  });
}

export async function markOfflineReturned(input: {
  booking: BookingDoc;
  recordedBy: string;
  refundAmount: number | null;
  refundExternalId?: string;
  customerNotes?: string;
  internalNotes?: string;
  photos?: File[];
  override?: boolean;
}): Promise<void> {
  if (isBuyBooking(input.booking)) {
    throw new Error("A buy booking does not return.");
  }
  if (!input.override && input.booking.status !== "delivered") {
    throw new Error("Return a delivered booking, or use an admin override.");
  }
  if (input.refundAmount != null) {
    throw new Error("Refund waits for completed.");
  }
  const internalNotes = input.override
    ? [input.internalNotes?.trim(), "admin override"].filter(Boolean).join(". ")
    : input.internalNotes;
  await writeStatusAudit({
    bookingId: input.booking.id,
    eventType: "returned",
    recordedBy: input.recordedBy,
    customerNotes: input.customerNotes,
    internalNotes,
    photos: input.photos,
  });
  await patchBooking(input.booking.id, { status: "returned" satisfies BookingStatus });
}

export async function markRequestedPending(input: {
  booking: BookingDoc;
  recordedBy: string;
  customerNotes?: string;
  internalNotes?: string;
  photos?: File[];
}): Promise<void> {
  if (input.booking.type !== "online" || input.booking.status !== "requested") {
    throw new Error("Set pending from an online requested booking.");
  }
  await patchBooking(input.booking.id, { status: "pending" satisfies BookingStatus });
  await writeStatusAudit({
    bookingId: input.booking.id,
    eventType: "pending",
    recordedBy: input.recordedBy,
    customerNotes: input.customerNotes,
    internalNotes: input.internalNotes,
    photos: input.photos,
  });
}

export function cancelRefundSlice(booking: BookingDoc): number {
  return booking.payment?.amount ?? booking.totalPrices.amount;
}

export function depositRefundSlice(booking: BookingDoc): number {
  return isBuyBooking(booking) ? 0 : booking.totalPrices.security;
}

export function resolveRefundAmount(choice: RefundChoice, amountRaw: string, slice: number): number | null {
  if (choice === "none") return null;
  if (!(slice > 0)) throw new Error("This refund slice is empty, so the refund is none.");
  const parsed = parseMoneyInput(amountRaw);
  if (!parsed.ok) throw new Error(parsed.error);
  if (choice === "full") {
    if (parsed.value !== slice) throw new Error("Full refund must equal the full amount.");
    return slice;
  }
  if (!(parsed.value > 0) || parsed.value >= slice) {
    throw new Error("Partial refund must be more than zero and less than the full amount.");
  }
  return parsed.value;
}

function refundRecord(amount: number | null | undefined, slice: number): { refundType: RefundChoice; refundAmount?: number } {
  if (amount == null) return { refundType: "none" };
  if (!Number.isFinite(amount) || !(amount > 0) || amount > slice) {
    throw new Error("Refund must be a partial or full amount.");
  }
  return { refundType: amount === slice ? "full" : "partial", refundAmount: amount };
}

export async function markOfflineCompleted(input: {
  booking: BookingDoc;
  recordedBy: string;
  customerNotes?: string;
  internalNotes?: string;
  photos?: File[];
  refundAmount?: number | null;
  refundExternalId?: string;
}): Promise<void> {
  if (isBuyBooking(input.booking)) {
    if (input.booking.status !== "delivered") {
      throw new Error("Complete a delivered buy booking.");
    }
    if (input.refundAmount != null) {
      throw new Error("A buy booking completes with no refund.");
    }
    await writeStatusAudit({
      bookingId: input.booking.id,
      eventType: "completed",
      recordedBy: input.recordedBy,
      customerNotes: input.customerNotes,
      internalNotes: input.internalNotes,
      photos: input.photos,
    });
    await patchBooking(input.booking.id, { status: "completed" satisfies BookingStatus });
    if (input.booking.invoice || input.booking.type === "offline") {
      await regenerateBookingInvoice({ ...input.booking, status: "completed" });
    }
    return;
  }
  if (input.booking.status !== "returned") {
    throw new Error("Complete a returned booking.");
  }
  const slice = depositRefundSlice(input.booking);
  if (input.refundAmount != null && !(slice > 0)) {
    throw new Error("No deposit, so no refund is written.");
  }
  const record = refundRecord(slice > 0 ? input.refundAmount : null, slice);
  const auditId = await writeStatusAudit({
    bookingId: input.booking.id,
    eventType: "completed",
    recordedBy: input.recordedBy,
    customerNotes: input.customerNotes,
    internalNotes: input.internalNotes,
    photos: input.photos,
    refundType: record.refundType,
    refundAmount: record.refundAmount,
  });
  const patch: Record<string, unknown> = { status: "completed" satisfies BookingStatus };
  if (record.refundAmount != null) {
    const refund: Record<string, unknown> = { amount: record.refundAmount, auditId };
    const externalId = input.refundExternalId?.trim();
    if (externalId) refund.externalId = externalId;
    patch.refund = refund;
  }
  await patchBooking(input.booking.id, patch);
  if (input.booking.invoice || input.booking.type === "offline") {
    const completed: BookingDoc = {
      ...input.booking,
      status: "completed",
      refund:
        record.refundAmount != null
          ? {
              amount: record.refundAmount,
              auditId,
              ...(input.refundExternalId?.trim() ? { externalId: input.refundExternalId.trim() } : {}),
            }
          : undefined,
    };
    await regenerateBookingInvoice(completed, {
      refundType: record.refundType,
      refundAmount: record.refundAmount,
      externalId: input.refundExternalId?.trim() || undefined,
    });
  }
}

export async function refundOnlineConfirmedCancel(input: {
  booking: BookingDoc;
  amount: number;
  customerNotes?: string;
}): Promise<void> {
  if (input.booking.type !== "online" || input.booking.status !== "confirmed") {
    throw new Error("Online confirmed cancel uses refundBooking.");
  }
  const slice = cancelRefundSlice(input.booking);
  const record = refundRecord(input.amount, slice);
  const call = httpsCallable(getFirebaseFunctions(), "refundBooking");
  try {
    await call({
      bookingId: input.booking.id,
      amount: input.amount,
      refundType: record.refundType,
      refundAmount: record.refundAmount,
      notes: input.customerNotes,
    });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
    if (code.includes("not-found") || code.includes("unavailable")) {
      throw new Error("Online cancel refund is not available yet.");
    }
    throw error instanceof Error ? error : new Error("Could not refund this booking.");
  }
}

export async function markOfflineCancelled(input: {
  booking: BookingDoc;
  recordedBy: string;
  customerNotes?: string;
  internalNotes?: string;
  photos?: File[];
  refundAmount?: number | null;
  refundExternalId?: string;
}): Promise<void> {
  if (input.booking.status !== "requested" && input.booking.status !== "pending" && input.booking.status !== "confirmed") {
    throw new Error("Cancel from requested, pending, or confirmed.");
  }
  if (input.booking.status !== "confirmed" && input.refundAmount != null) {
    throw new Error("Cancel from requested or pending writes no refund.");
  }
  if (input.booking.type === "online" && input.booking.status === "confirmed" && input.refundAmount != null) {
    throw new Error("Online confirmed cancel uses refundBooking.");
  }
  const photos = input.photos;
  const slice = cancelRefundSlice(input.booking);
  const record = input.booking.status === "confirmed" ? refundRecord(input.refundAmount, slice) : undefined;
  const forfeiting = input.booking.status === "confirmed" && Boolean(input.booking.invoice);
  const internalNotes = forfeiting
    ? [input.internalNotes?.trim(), "invoice forfeited"].filter(Boolean).join(". ").slice(0, 3999)
    : input.internalNotes;
  const auditId = await writeStatusAudit({
    bookingId: input.booking.id,
    eventType: "cancelled",
    recordedBy: input.recordedBy,
    customerNotes: input.customerNotes,
    internalNotes,
    photos,
    refundType: record?.refundType,
    refundAmount: record?.refundAmount,
  });
  const patch: Record<string, unknown> = { status: "cancelled" satisfies BookingStatus };
  if (record?.refundAmount != null) {
    const refund: Record<string, unknown> = { amount: record.refundAmount, auditId };
    const externalId = input.refundExternalId?.trim();
    if (externalId) refund.externalId = externalId;
    patch.refund = refund;
  }
  await patchBooking(input.booking.id, patch);
  if (forfeiting) await forfeitBookingInvoice(input.booking.id);
}

export async function uploadOfflineInvoice(bookingId: string, pdf: Uint8Array): Promise<void> {
  const path = bookingInvoicePath(bookingId);
  await uploadBytes(ref(getFirebaseStorage(), path), pdf, { contentType: "application/pdf" });
}

export async function saveBookingInvoice(bookingId: string): Promise<void> {
  await patchBooking(bookingId, {
    invoice: bookingInvoicePath(bookingId),
  });
}

async function forfeitBookingInvoice(bookingId: string): Promise<void> {
  await patchBooking(bookingId, { invoice: deleteField() });
  try {
    await deleteObject(ref(getFirebaseStorage(), bookingInvoicePath(bookingId)));
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
    if (!code.includes("object-not-found") && !code.includes("storage/object-not-found")) throw error;
  }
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
