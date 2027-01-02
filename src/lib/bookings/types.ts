export const BOOKING_TYPES = ["online", "offline"] as const;
export const BOOKING_SOURCES = ["cart", "bookings", "payment gateway"] as const;
export const BOOKING_HANDOVERS = ["home_delivery", "store_pickup"] as const;
export const BOOKING_OFFERS = ["buy", "rent"] as const;
export const OFFLINE_SOURCES = ["cart", "bookings"] as const;
export const BOOKING_STATUSES = [
  "requested",
  "pending",
  "confirmed",
  "delivered",
  "returned",
  "completed",
  "cancelled",
] as const;
export const OFFLINE_PAYMENT_METHODS = ["offline", "upi", "credit_card", "debit_card"] as const;
export const REFUND_CHOICES = ["none", "partial", "full"] as const;
export const AUDIT_EVENT_TYPES = [
  "requested",
  "pending",
  "confirmed",
  "delivered",
  "returned",
  "completed",
  "cancelled",
  "others",
] as const;

export type BookingType = (typeof BOOKING_TYPES)[number];
export type BookingSource = (typeof BOOKING_SOURCES)[number];
export type BookingHandover = (typeof BOOKING_HANDOVERS)[number];
export type BookingOffer = (typeof BOOKING_OFFERS)[number];
export type OfflineSource = (typeof OFFLINE_SOURCES)[number];
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type OfflinePaymentMethod = (typeof OFFLINE_PAYMENT_METHODS)[number];
export type RefundChoice = (typeof REFUND_CHOICES)[number];
export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[number];

/** Snapshot of that product or combo’s catalogue dayPrices at pending write. */
export type BookingDayPrice = {
  days: number;
  price: number;
  discountedPrice?: number;
};

export type BookingItem = {
  productId?: string;
  comboId?: string;
  qty: number;
  offer: BookingOffer;
  size?: string;
  securityDeposit?: number;
  securityOverride?: number;
  dayPrices?: BookingDayPrice[];
};

export type BookingAuditAsset = {
  type: "photo";
  url: string;
};

export type BookingAudit = {
  id: string;
  eventType: AuditEventType;
  audience: Array<"customer" | "admin">;
  customerId: string;
  at: string;
  customerNotes?: string;
  internalNotes?: string;
  assets?: BookingAuditAsset[];
  refundType?: RefundChoice;
  refundAmount?: number;
};

export type BookingPayment = {
  method: "offline" | "upi" | "credit_card" | "debit_card" | "online";
  amount: number;
  recordedBy: string;
  recordedAt: string;
  externalId?: string;
  auditId?: string;
};

export type BookingRefund = {
  amount: number;
  externalId?: string;
  auditId?: string;
};

export type RentTotalPrices = {
  amount: number;
  delivery: number;
  pickup: number;
  rental: number;
  security: number;
};

export type BuyTotalPrices = {
  amount: number;
  delivery: number;
  sale: number;
};

export type BookingTotalPrices = RentTotalPrices | BuyTotalPrices;

type BookingBase = {
  id: string;
  type: BookingType;
  source: BookingSource;
  handover: BookingHandover;
  customerId: string;
  items: BookingItem[];
  deliveryDate: string;
  /** One-way driving km store → customer. Present only for `home_delivery`. */
  km?: number;
  payment?: BookingPayment;
  refund?: BookingRefund;
  invoice?: string;
  status: BookingStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type RentBookingDoc = BookingBase & {
  offer: "rent";
  pickupDate: string;
  days: number;
  totalPrices: RentTotalPrices;
};

export type BuyBookingDoc = BookingBase & {
  offer: "buy";
  totalPrices: BuyTotalPrices;
};

export type BookingDoc = RentBookingDoc | BuyBookingDoc;

export function isBuyBooking(booking: BookingDoc): booking is BuyBookingDoc {
  return booking.offer === "buy";
}

export type PendingRentWrite = {
  offer: "rent";
  id: string;
  source: OfflineSource;
  handover: BookingHandover;
  customerId: string;
  items: BookingItem[];
  deliveryDate: string;
  pickupDate: string;
  days: number;
  totalPrices: Omit<RentTotalPrices, "amount">;
  createdBy: string;
};

export type PendingBuyWrite = {
  offer: "buy";
  id: string;
  source: OfflineSource;
  handover: BookingHandover;
  customerId: string;
  items: BookingItem[];
  deliveryDate: string;
  totalPrices: Omit<BuyTotalPrices, "amount">;
  createdBy: string;
};

export type PendingOfflineWrite = PendingRentWrite | PendingBuyWrite;
