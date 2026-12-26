import {
  Timestamp,
  collection,
  getCountFromServer,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { bookingFromData, type BookingDoc } from "@/lib/bookings";
import { getFirebaseFirestore } from "@/lib/firebase";

/** Slim count ids. Bookings only. */
export type AnalyticsCountId = "bookingsMonth" | "bookingsTotal";

export type AnalyticsMoneyId = "revenueMonth" | "revenueTotal" | "refundedMonth" | "refundedTotal";

export interface AnalyticsCountQuery {
  id: AnalyticsCountId;
  collection: "bookings";
}

export interface AnalyticsCountValue {
  id: AnalyticsCountId;
  value: number;
}

export interface MoneyCard {
  id: AnalyticsMoneyId;
  value: number;
}

export interface AnalyticsSnapshot {
  counts: AnalyticsCountValue[];
  money: MoneyCard[];
}

/** Named-query registry. Count cards only. */
export const analyticsCountQueries: AnalyticsCountQuery[] = [
  { id: "bookingsMonth", collection: "bookings" },
  { id: "bookingsTotal", collection: "bookings" },
];

export const analyticsMoneyIds: AnalyticsMoneyId[] = [
  "revenueMonth",
  "revenueTotal",
  "refundedMonth",
  "refundedTotal",
];

export function countLabel(id: AnalyticsCountId): string {
  if (id === "bookingsMonth") return "Bookings this month";
  return "Bookings total";
}

export function moneyLabel(id: AnalyticsMoneyId): string {
  if (id === "revenueMonth") return "Paid revenue this month";
  if (id === "revenueTotal") return "Paid revenue total";
  if (id === "refundedMonth") return "Refunded this month";
  return "Refunded total";
}

/** UTC year-month of createdAt. Shop timezone stays unconfirmed. */
export function utcMonthWindow(now = new Date()): {
  start: Date;
  end: Date;
  startIso: string;
  endIso: string;
} {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 1));
  return { start, end, startIso: start.toISOString(), endIso: end.toISOString() };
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

async function countAll(): Promise<number> {
  const snap = await getCountFromServer(collection(getFirebaseFirestore(), "bookings"));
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

function moneyFrom(bookings: BookingDoc[], startIso: string, endIso: string): MoneyCard[] {
  const sums = {
    revenueMonth: 0,
    revenueTotal: 0,
    refundedMonth: 0,
    refundedTotal: 0,
  };
  for (const booking of bookings) {
    const month = inMonth(booking.createdAt, startIso, endIso);
    if (booking.payment) {
      sums.revenueTotal += booking.totalPrices.amount;
      if (month) sums.revenueMonth += booking.totalPrices.amount;
    }
    if (booking.refund) {
      sums.refundedTotal += booking.refund.amount;
      if (month) sums.refundedMonth += booking.refund.amount;
    }
  }
  return analyticsMoneyIds.map((id) => ({ id, value: sums[id] }));
}

export async function loadAnalytics(): Promise<AnalyticsSnapshot> {
  const { start, end, startIso, endIso } = utcMonthWindow();
  const [counts, bookingSnap] = await Promise.all([
    Promise.all(
      analyticsCountQueries.map(async (metric) => ({
        id: metric.id,
        value: metric.id === "bookingsMonth" ? await countBookingsMonth(start, end, startIso, endIso) : await countAll(),
      })),
    ),
    getDocs(collection(getFirebaseFirestore(), "bookings")),
  ]);
  const bookings = bookingSnap.docs.flatMap((row) => {
    const booking = bookingFromSnap(row.id, row.data() as Record<string, unknown>);
    return booking ? [booking] : [];
  });
  return {
    counts,
    money: moneyFrom(bookings, startIso, endIso),
  };
}
