import {
  AUDIT_EVENT_TYPES,
  BOOKING_HANDOVERS,
  BOOKING_OFFERS,
  BOOKING_SOURCES,
  BOOKING_STATUSES,
  BOOKING_TYPES,
  REFUND_CHOICES,
  type AuditEventType,
  type BookingAudit,
  type BookingAuditAsset,
  type BookingDayPrice,
  type BookingDoc,
  type BookingItem,
  type BookingPayment,
  type BookingRefund,
  type BookingHandover,
  type BookingOffer,
  type BookingSource,
  type BookingStatus,
  type BookingType,
  type BuyTotalPrices,
  type RefundChoice,
  type RentTotalPrices,
} from "./types";
import { isBuyBooking } from "./types";
import { handoverFromFees } from "./handover";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function money(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function asType(value: unknown): BookingType | null {
  return BOOKING_TYPES.includes(value as BookingType) ? (value as BookingType) : null;
}

function asSource(value: unknown): BookingSource | null {
  return BOOKING_SOURCES.includes(value as BookingSource) ? (value as BookingSource) : null;
}

function asHandover(value: unknown): BookingHandover | null {
  return BOOKING_HANDOVERS.includes(value as BookingHandover) ? (value as BookingHandover) : null;
}

function asStatus(value: unknown): BookingStatus | null {
  return BOOKING_STATUSES.includes(value as BookingStatus) ? (value as BookingStatus) : null;
}

function asOffer(value: unknown): BookingOffer | null {
  return BOOKING_OFFERS.includes(value as BookingOffer) ? (value as BookingOffer) : null;
}

function dayPriceFrom(value: unknown): BookingDayPrice | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const days = row.days;
  const price = money(row.price);
  if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || price == null) return null;
  const out: BookingDayPrice = { days, price };
  const discounted = money(row.discountedPrice);
  if (discounted != null) out.discountedPrice = discounted;
  return out;
}

function dayPricesFrom(value: unknown): BookingDayPrice[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const rows = value.flatMap((row) => {
    const parsed = dayPriceFrom(row);
    return parsed ? [parsed] : [];
  });
  return rows.length > 0 ? rows : undefined;
}

function itemFrom(value: unknown, bookingOffer: BookingOffer): BookingItem | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const qty = row.qty;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1) return null;
  const productId = text(row.productId);
  const comboId = text(row.comboId);
  if (Boolean(productId) === Boolean(comboId)) return null;
  const size = text(row.size);
  const offer = asOffer(row.offer) ?? bookingOffer;
  if (offer !== bookingOffer) return null;
  const item: BookingItem = { qty, offer };
  if (productId) item.productId = productId;
  else item.comboId = comboId;
  if (size) item.size = size;
  if (offer === "rent") {
    const securityDeposit = money(row.securityDeposit);
    if (securityDeposit != null) item.securityDeposit = securityDeposit;
    const securityOverride = money(row.securityOverride);
    if (securityOverride != null && Number.isInteger(securityOverride) && securityOverride >= 0) {
      item.securityOverride = securityOverride;
    }
    const dayPrices = dayPricesFrom(row.dayPrices);
    if (dayPrices) item.dayPrices = dayPrices;
  }
  return item;
}

function paymentFrom(value: unknown): BookingPayment | undefined {
  if (!value || typeof value !== "object") return undefined;
  const row = value as Record<string, unknown>;
  const method = text(row.method);
  const amount = money(row.amount);
  const recordedBy = text(row.recordedBy);
  const recordedAt = text(row.recordedAt);
  if (!method || amount == null || !recordedBy || !recordedAt) return undefined;
  if (!["offline", "upi", "credit_card", "debit_card", "online"].includes(method)) return undefined;
  const payment: BookingPayment = {
    method: method as BookingPayment["method"],
    amount,
    recordedBy,
    recordedAt,
  };
  const externalId = text(row.externalId);
  const auditId = text(row.auditId);
  if (externalId) payment.externalId = externalId;
  if (auditId) payment.auditId = auditId;
  return payment;
}

function refundFrom(value: unknown): BookingRefund | undefined {
  if (!value || typeof value !== "object") return undefined;
  const row = value as Record<string, unknown>;
  const amount = money(row.amount);
  if (amount == null) return undefined;
  const refund: BookingRefund = { amount };
  const externalId = text(row.externalId);
  const auditId = text(row.auditId);
  if (externalId) refund.externalId = externalId;
  if (auditId) refund.auditId = auditId;
  return refund;
}

function invoiceFrom(value: unknown): string | undefined {
  const path = text(value);
  return path || undefined;
}

export function bookingFromData(id: string, data: Record<string, unknown>): BookingDoc | null {
  const type = asType(data.type);
  const source = asSource(data.source);
  const status = asStatus(data.status);
  const storedHandover = asHandover(data.handover);
  const customerId = text(data.customerId);
  const storedOffer = asOffer(data.offer);
  const offer: BookingOffer = storedOffer ?? (buyTotalsFrom(data.totalPrices) ? "buy" : "rent");
  const items = Array.isArray(data.items) ? data.items.flatMap((row) => {
    const item = itemFrom(row, offer);
    return item ? [item] : [];
  }) : [];
  const createdBy = text(data.createdBy);
  const createdAt = text(data.createdAt);
  const updatedAt = text(data.updatedAt);
  if (!type || !source || !status || !customerId || items.length === 0) return null;
  if (!createdBy || !createdAt || !updatedAt) return null;
  const km = money(data.km);
  const base = {
    id: text(data.id) || id,
    type,
    source,
    customerId,
    items,
    deliveryDate: text(data.deliveryDate),
    ...(km != null ? { km } : {}),
    payment: paymentFrom(data.payment),
    refund: refundFrom(data.refund),
    invoice: invoiceFrom(data.invoice),
    status,
    createdBy,
    createdAt,
    updatedAt,
  };
  if (offer === "buy") {
    const totalPrices = buyTotalsFrom(data.totalPrices);
    if (!totalPrices) return null;
    if (status === "returned") return null;
    return {
      ...base,
      offer: "buy",
      handover: storedHandover ?? handoverFromFees(totalPrices.delivery, 0),
      totalPrices,
    };
  }
  const days = data.days;
  const totalPrices = rentTotalsFrom(data.totalPrices);
  if (typeof days !== "number" || !Number.isInteger(days) || days < 1) return null;
  if (!totalPrices) return null;
  return {
    ...base,
    offer: "rent",
    handover: storedHandover ?? handoverFromFees(totalPrices.delivery, totalPrices.pickup),
    pickupDate: text(data.pickupDate),
    days,
    totalPrices,
  };
}

function rentTotalsFrom(value: unknown): RentTotalPrices | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const amount = money(row.amount);
  const delivery = money(row.delivery);
  const pickup = money(row.pickup);
  const rental = money(row.rental);
  const security = money(row.security);
  if (amount == null || delivery == null || pickup == null || rental == null || security == null) return null;
  if (amount !== rental + delivery + pickup + security) return null;
  return { amount, delivery, pickup, rental, security };
}

function buyTotalsFrom(value: unknown): BuyTotalPrices | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const amount = money(row.amount);
  const delivery = money(row.delivery);
  const sale = money(row.sale);
  if (amount == null || delivery == null || sale == null) return null;
  if (amount !== sale + delivery) return null;
  return { amount, delivery, sale };
}

export function bookingTotalPrices(parts: {
  rental: number;
  delivery: number;
  pickup: number;
  security: number;
}): RentTotalPrices {
  return {
    amount: parts.rental + parts.delivery + parts.pickup + parts.security,
    delivery: parts.delivery,
    pickup: parts.pickup,
    rental: parts.rental,
    security: parts.security,
  };
}

export function buyTotalPrices(parts: { sale: number; delivery: number }): BuyTotalPrices {
  return {
    amount: parts.sale + parts.delivery,
    delivery: parts.delivery,
    sale: parts.sale,
  };
}

export function bookingPickupDate(booking: BookingDoc): string {
  return isBuyBooking(booking) ? "" : booking.pickupDate;
}

export function bookingDays(booking: BookingDoc): number | null {
  return isBuyBooking(booking) ? null : booking.days;
}

export function rupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function asEventType(value: unknown): AuditEventType | null {
  return AUDIT_EVENT_TYPES.includes(value as AuditEventType) ? (value as AuditEventType) : null;
}

function asRefundType(value: unknown): RefundChoice | null {
  return REFUND_CHOICES.includes(value as RefundChoice) ? (value as RefundChoice) : null;
}

function audienceFrom(value: unknown): Array<"customer" | "admin"> | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 2) return null;
  const rows: Array<"customer" | "admin"> = [];
  for (const item of value) {
    if (item !== "customer" && item !== "admin") return null;
    rows.push(item);
  }
  return rows;
}

function auditAssetFrom(value: unknown): BookingAuditAsset | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (text(row.type) !== "photo") return null;
  const url = text(row.url);
  if (!url) return null;
  return { type: "photo", url };
}

export function auditFromData(id: string, data: Record<string, unknown>): BookingAudit | null {
  const eventType = asEventType(data.eventType);
  const audience = audienceFrom(data.audience);
  const customerId = text(data.customerId);
  const at = text(data.at);
  if (!eventType || !audience || !customerId || !at) return null;
  const audit: BookingAudit = {
    id: text(data.id) || id,
    eventType,
    audience,
    customerId,
    at,
  };
  const customerNotes = text(data.customerNotes) || text(data.notes);
  if (customerNotes) audit.customerNotes = customerNotes;
  const internalNotes = text(data.internalNotes);
  if (internalNotes) audit.internalNotes = internalNotes;
  const refundType = asRefundType(data.refundType);
  if (refundType) {
    audit.refundType = refundType;
    if (refundType !== "none") {
      const refundAmount = money(data.refundAmount);
      if (refundAmount != null) audit.refundAmount = refundAmount;
    }
  }
  if (Array.isArray(data.assets) && data.assets.length > 0) {
    const assets = data.assets.flatMap((row) => {
      const asset = auditAssetFrom(row);
      return asset ? [asset] : [];
    });
    if (assets.length > 0) audit.assets = assets;
  }
  return audit;
}

export function parseMoneyInput(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter an amount." };
  if (!/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(trimmed)) return { ok: false, error: "Amount must be rupees." };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return { ok: false, error: "Amount must be rupees." };
  return { ok: true, value };
}
