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

/** Top-level collections the admin already reads. Roles live on customers. */
export const analyticsCollections = [
  "products",
  "customers",
  "bookings",
  "categories",
  "tags",
  "collections",
  "combos",
] as const;

export type AnalyticsCollectionId = (typeof analyticsCollections)[number];

/** Slim count ids. Bookings only. */
export type AnalyticsCountId = "bookingsMonth";

export type AnalyticsMoneyId = "revenueMonth" | "revenueTotal" | "refundedMonth" | "refundedTotal";

export interface AnalyticsCountQuery {
  id: AnalyticsCountId;
  collection: "bookings";
}

export interface AnalyticsCountValue {
  id: AnalyticsCountId;
  value: number;
}

export interface AnalyticsCollectionValue {
  id: AnalyticsCollectionId;
  value: number | null;
}

export interface MoneyCard {
  id: AnalyticsMoneyId;
  value: number;
}

export interface AnalyticsSnapshot {
  collections: AnalyticsCollectionValue[];
  counts: AnalyticsCountValue[];
  money: MoneyCard[];
}

/** Named-query registry. Count cards only. */
export const analyticsCountQueries: AnalyticsCountQuery[] = [{ id: "bookingsMonth", collection: "bookings" }];

export const analyticsMoneyIds: AnalyticsMoneyId[] = [
  "revenueMonth",
  "revenueTotal",
  "refundedMonth",
  "refundedTotal",
];

export function collectionLabel(id: AnalyticsCollectionId): string {
  if (id === "products") return "Products";
  if (id === "customers") return "Customers";
  if (id === "bookings") return "Bookings";
  if (id === "categories") return "Categories";
  if (id === "tags") return "Tags";
  if (id === "collections") return "Collections";
  return "Combos";
}

export function countLabel(_id: AnalyticsCountId): string {
  return "Bookings this month";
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

async function countCollection(name: AnalyticsCollectionId): Promise<number> {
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
  const [collections, counts, bookingSnap] = await Promise.all([
    Promise.all(
      analyticsCollections.map(async (id) => {
        try {
          return { id, value: await countCollection(id) };
        } catch {
          return { id, value: null };
        }
      }),
    ),
    Promise.all(
      analyticsCountQueries.map(async (metric) => ({
        id: metric.id,
        value: await countBookingsMonth(start, end, startIso, endIso),
      })),
    ),
    getDocs(collection(getFirebaseFirestore(), "bookings")),
  ]);
  const bookings = bookingSnap.docs.flatMap((row) => {
    const booking = bookingFromSnap(row.id, row.data() as Record<string, unknown>);
    return booking ? [booking] : [];
  });
  return {
    collections,
    counts,
    money: moneyFrom(bookings, startIso, endIso),
  };
}
