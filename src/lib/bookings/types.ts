export const BOOKING_TYPES = ["online", "offline"] as const;
export const BOOKING_SOURCES = ["cart", "bookings", "payment gateway"] as const;
export const OFFLINE_SOURCES = ["cart", "bookings"] as const;
export const BOOKING_STATUSES = [
  "pending",
  "ready",
  "failed",
  "confirmed",
  "delivered",
  "returned",
  "cancelled",
  "refunded",
] as const;

export type BookingType = (typeof BOOKING_TYPES)[number];
export type BookingSource = (typeof BOOKING_SOURCES)[number];
export type OfflineSource = (typeof OFFLINE_SOURCES)[number];
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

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
  size?: string;
  securityDeposit?: number;
  dayPrices?: BookingDayPrice[];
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

export type BookingDoc = {
  id: string;
  type: BookingType;
  source: BookingSource;
  customerId: string;
  items: BookingItem[];
  deliveryDate: string;
  pickupDate: string;
  days: number;
  totalRentalCost: number;
  totalDeliveryCost: number;
  totalPickupCost: number;
  totalSecurityDeposit: number;
  total: number;
  payment?: BookingPayment;
  refund?: BookingRefund;
  status: BookingStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type PendingOfflineWrite = {
  id: string;
  source: OfflineSource;
  customerId: string;
  items: BookingItem[];
  deliveryDate: string;
  pickupDate: string;
  days: number;
  totalRentalCost: number;
  totalDeliveryCost: number;
  totalPickupCost: number;
  totalSecurityDeposit: number;
  createdBy: string;
};
