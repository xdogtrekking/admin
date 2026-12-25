import {
  Timestamp,
  collection,
  getCountFromServer,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import {
  BOOKING_SOURCES,
  BOOKING_STATUSES,
  BOOKING_TYPES,
  bookingFromData,
  type BookingDoc,
} from "@/lib/bookings";
import { getFirebaseFirestore } from "@/lib/firebase";

/** v2 count ids. Docs: features/admin-analytics.md */
export type AnalyticsCountId = "users" | "products" | "combos" | "bookingsMonth" | "bookingsTotal";

export type AnalyticsMoneyId =
  | "revenueMonth"
  | "revenueTotal"
  | "rentalMonth"
  | "rentalTotal"
  | "deliveryMonth"
  | "deliveryTotal"
  | "pickupMonth"
  | "pickupTotal"
  | "securityMonth"
  | "securityTotal"
  | "refundedMonth"
  | "refundedTotal";

export type PaymentMethod = "offline" | "upi" | "credit_card" | "debit_card" | "online";

const PAYMENT_METHODS: PaymentMethod[] = ["offline", "upi", "credit_card", "debit_card", "online"];
const CATALOG_STATUSES = ["draft", "published", "deleted"] as const;

export interface AnalyticsCountQuery {
  id: AnalyticsCountId;
  collection: "customers" | "products" | "combos" | "bookings";
}

export interface AnalyticsCountValue {
  id: AnalyticsCountId;
  value: number;
}

export interface MoneyCard {
  id: AnalyticsMoneyId;
  value: number;
}

export interface MixRow {
  key: string;
  month: number;
  total: number;
}

export interface MixGroup {
  id: string;
  label: string;
  month: boolean;
  rows: MixRow[];
}

export interface DayRevenue {
  day: string;
  online: number;
  offline: number;
}

export interface RankRow {
  id: string;
  monthQty: number;
  totalQty: number;
}

export interface AnalyticsSnapshot {
  counts: AnalyticsCountValue[];
  money: MoneyCard[];
  mix: MixGroup[];
  days: DayRevenue[];
  products: RankRow[];
  combos: RankRow[];
}

/** Named-query registry. Count cards only. */
export const analyticsCountQueries: AnalyticsCountQuery[] = [
  { id: "users", collection: "customers" },
  { id: "products", collection: "products" },
  { id: "combos", collection: "combos" },
  { id: "bookingsMonth", collection: "bookings" },
  { id: "bookingsTotal", collection: "bookings" },
];

export function countLabel(id: AnalyticsCountId): string {
  if (id === "users") return "Users";
  if (id === "products") return "Products";
  if (id === "combos") return "Combos";
  if (id === "bookingsMonth") return "Bookings this month";
  return "Bookings total";
}

export function moneyLabel(id: AnalyticsMoneyId): string {
  if (id === "revenueMonth") return "Paid revenue this month";
  if (id === "revenueTotal") return "Paid revenue total";
  if (id === "rentalMonth") return "Rental this month";
  if (id === "rentalTotal") return "Rental total";
  if (id === "deliveryMonth") return "Delivery this month";
  if (id === "deliveryTotal") return "Delivery total";
  if (id === "pickupMonth") return "Pickup this month";
  if (id === "pickupTotal") return "Pickup total";
  if (id === "securityMonth") return "Security this month";
  if (id === "securityTotal") return "Security total";
  if (id === "refundedMonth") return "Refunded this month";
  return "Refunded total";
}

/** UTC year-month of createdAt. Shop timezone stays unconfirmed. */
export function utcMonthWindow(now = new Date()): {
  start: Date;
  end: Date;
  startIso: string;
  endIso: string;
  days: string[];
} {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 1));
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const days = Array.from({ length: last }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    const monthText = String(month + 1).padStart(2, "0");
    return `${year}-${monthText}-${day}`;
  });
  return { start, end, startIso: start.toISOString(), endIso: end.toISOString(), days };
}

function createdAtIso(value: unknown): string {
  if (typeof value === "string" && value) return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value && typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    const date = (value as { toDate: () => Date }).toDate();
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString() : "";
  }
  return "";
}

function bookingFromSnap(id: string, data: Record<string, unknown>): BookingDoc | null {
  const createdAt = createdAtIso(data.createdAt);
  if (!createdAt) return null;
  return bookingFromData(id, { ...data, createdAt });
}

function inMonth(createdAt: string, startIso: string, endIso: string): boolean {
  return createdAt >= startIso && createdAt < endIso;
}

function utcDay(createdAt: string): string {
  return createdAt.slice(0, 10);
}

async function countAll(name: AnalyticsCountQuery["collection"]): Promise<number> {
  const snap = await getCountFromServer(collection(getFirebaseFirestore(), name));
  return snap.data().count;
}

async function countBookingsMonth(start: Date, end: Date, startIso: string, endIso: string): Promise<number> {
  const ref = collection(getFirebaseFirestore(), "bookings");
  const [stamped, iso] = await Promise.all([
    getCountFromServer(
      query(ref, where("createdAt", ">=", Timestamp.fromDate(start)), where("createdAt", "<", Timestamp.fromDate(end))),
    ),
    getCountFromServer(query(ref, where("createdAt", ">=", startIso), where("createdAt", "<", endIso))),
  ]);
  return stamped.data().count + iso.data().count;
}

async function countStatus(name: "products" | "combos", status: (typeof CATALOG_STATUSES)[number]): Promise<number> {
  const snap = await getCountFromServer(
    query(collection(getFirebaseFirestore(), name), where("status", "==", status)),
  );
  return snap.data().count;
}

function emptyMix(keys: readonly string[]): MixRow[] {
  return keys.map((key) => ({ key, month: 0, total: 0 }));
}

function bump(rows: MixRow[], key: string, month: boolean) {
  const row = rows.find((item) => item.key === key);
  if (!row) return;
  row.total += 1;
  if (month) row.month += 1;
}

function rankLines(
  bookings: BookingDoc[],
  field: "productId" | "comboId",
  startIso: string,
  endIso: string,
): RankRow[] {
  const month = new Map<string, number>();
  const total = new Map<string, number>();
  for (const booking of bookings) {
    if (!booking.payment) continue;
    const monthHit = inMonth(booking.createdAt, startIso, endIso);
    for (const item of booking.items) {
      const id = field === "productId" ? item.productId : item.comboId;
      const other = field === "productId" ? item.comboId : item.productId;
      if (!id || other) continue;
      total.set(id, (total.get(id) ?? 0) + item.qty);
      if (monthHit) month.set(id, (month.get(id) ?? 0) + item.qty);
    }
  }
  return [...total.entries()]
    .map(([id, totalQty]) => ({ id, monthQty: month.get(id) ?? 0, totalQty }))
    .sort((a, b) => b.monthQty - a.monthQty || b.totalQty - a.totalQty || a.id.localeCompare(b.id));
}

function moneyFrom(bookings: BookingDoc[], startIso: string, endIso: string): MoneyCard[] {
  const sums = {
    revenueMonth: 0,
    revenueTotal: 0,
    rentalMonth: 0,
    rentalTotal: 0,
    deliveryMonth: 0,
    deliveryTotal: 0,
    pickupMonth: 0,
    pickupTotal: 0,
    securityMonth: 0,
    securityTotal: 0,
    refundedMonth: 0,
    refundedTotal: 0,
  };
  for (const booking of bookings) {
    const month = inMonth(booking.createdAt, startIso, endIso);
    if (booking.payment) {
      sums.revenueTotal += booking.totalPrices.amount;
      sums.rentalTotal += booking.totalPrices.rental;
      sums.deliveryTotal += booking.totalPrices.delivery;
      sums.pickupTotal += booking.totalPrices.pickup;
      sums.securityTotal += booking.totalPrices.security;
      if (month) {
        sums.revenueMonth += booking.totalPrices.amount;
        sums.rentalMonth += booking.totalPrices.rental;
        sums.deliveryMonth += booking.totalPrices.delivery;
        sums.pickupMonth += booking.totalPrices.pickup;
        sums.securityMonth += booking.totalPrices.security;
      }
    }
    if (booking.refund) {
      sums.refundedTotal += booking.refund.amount;
      if (month) sums.refundedMonth += booking.refund.amount;
    }
  }
  return (Object.keys(sums) as AnalyticsMoneyId[]).map((id) => ({ id, value: sums[id] }));
}

function mixFrom(bookings: BookingDoc[], startIso: string, endIso: string): MixGroup[] {
  const status = emptyMix(BOOKING_STATUSES);
  const type = emptyMix(BOOKING_TYPES);
  const source = emptyMix(BOOKING_SOURCES);
  const method = emptyMix(PAYMENT_METHODS);
  for (const booking of bookings) {
    const month = inMonth(booking.createdAt, startIso, endIso);
    bump(status, booking.status, month);
    bump(type, booking.type, month);
    bump(source, booking.source, month);
    if (booking.payment) bump(method, booking.payment.method, month);
  }
  return [
    { id: "status", label: "Status", month: true, rows: status },
    { id: "type", label: "Type", month: true, rows: type },
    { id: "source", label: "Source", month: true, rows: source },
    { id: "payment", label: "Payment method", month: true, rows: method },
  ];
}

function daysFrom(bookings: BookingDoc[], days: string[], startIso: string, endIso: string): DayRevenue[] {
  const rows = days.map((day) => ({ day, online: 0, offline: 0 }));
  const byDay = new Map(rows.map((row) => [row.day, row]));
  for (const booking of bookings) {
    if (!booking.payment || !inMonth(booking.createdAt, startIso, endIso)) continue;
    const row = byDay.get(utcDay(booking.createdAt));
    if (!row) continue;
    if (booking.type === "online") row.online += booking.totalPrices.amount;
    else row.offline += booking.totalPrices.amount;
  }
  return rows;
}

async function catalogMix(name: "products" | "combos"): Promise<MixGroup> {
  const rows = await Promise.all(
    CATALOG_STATUSES.map(async (status) => ({
      key: status,
      month: 0,
      total: await countStatus(name, status),
    })),
  );
  return { id: name, label: name === "products" ? "Products" : "Combos", month: false, rows };
}

export async function loadAnalytics(): Promise<AnalyticsSnapshot> {
  const { start, end, startIso, endIso, days } = utcMonthWindow();
  const [counts, bookingSnap, productMix, comboMix] = await Promise.all([
    Promise.all(
      analyticsCountQueries.map(async (metric) => ({
        id: metric.id,
        value:
          metric.id === "bookingsMonth"
            ? await countBookingsMonth(start, end, startIso, endIso)
            : await countAll(metric.collection),
      })),
    ),
    getDocs(collection(getFirebaseFirestore(), "bookings")),
    catalogMix("products"),
    catalogMix("combos"),
  ]);
  const bookings = bookingSnap.docs.flatMap((row) => {
    const booking = bookingFromSnap(row.id, row.data() as Record<string, unknown>);
    return booking ? [booking] : [];
  });
  return {
    counts,
    money: moneyFrom(bookings, startIso, endIso),
    mix: [...mixFrom(bookings, startIso, endIso), productMix, comboMix],
    days: daysFrom(bookings, days, startIso, endIso),
    products: rankLines(bookings, "productId", startIso, endIso),
    combos: rankLines(bookings, "comboId", startIso, endIso),
  };
}
