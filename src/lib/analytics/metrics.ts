import { Timestamp, collection, getCountFromServer, getDocs } from "firebase/firestore";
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

export type AnalyticsMoneyId = "revenueMonth" | "revenueTotal" | "refundedMonth" | "refundedTotal";

export interface AnalyticsCollectionValue {
  id: AnalyticsCollectionId;
  value: number | null;
}

export interface MoneyCard {
  id: AnalyticsMoneyId;
  value: number;
}

/** Slim booking row for month reports. Amount is `totalPrices.amount`. */
export interface AnalyticsBookingRow {
  createdAt: string;
  paid: boolean;
  amount: number;
}

export interface AnalyticsSnapshot {
  collections: AnalyticsCollectionValue[];
  money: MoneyCard[];
  bookings: AnalyticsBookingRow[];
}

export interface MonthRef {
  year: number;
  month: number;
}

export interface DayBookings {
  day: number;
  bookings: number;
  revenue: number;
}

export interface MonthReport {
  year: number;
  month: number;
  monthLabel: string;
  daysInMonth: number;
  bookingsInMonth: number;
  totalRevenue: number;
  averageBookingsPerDay: number;
  projectedBookingsAmount: number;
  projectedRevenueAmount: number;
  days: DayBookings[];
  peakDay: number | null;
  peakBookings: number;
  peakRevenue: number;
}

export const analyticsMoneyIds: AnalyticsMoneyId[] = [
  "revenueMonth",
  "revenueTotal",
  "refundedMonth",
  "refundedTotal",
];

export const monthMetricIds = ["Bookings", "Total Revenue", "Avg Bookings", "Proj Bookings", "Proj Revenue"] as const;

export type MonthMetricId = (typeof monthMetricIds)[number];

export function collectionLabel(id: AnalyticsCollectionId): string {
  if (id === "products") return "Products";
  if (id === "customers") return "Customers";
  if (id === "bookings") return "Bookings";
  if (id === "categories") return "Categories";
  if (id === "tags") return "Tags";
  if (id === "collections") return "Collections";
  return "Combos";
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

export function utcMonthRef(now = new Date()): MonthRef {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
}

export function monthKey(ref: MonthRef): string {
  return `${ref.year}-${String(ref.month + 1).padStart(2, "0")}`;
}

export function monthLabel(ref: MonthRef): string {
  return new Date(Date.UTC(ref.year, ref.month, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function daysInUtcMonth(ref: MonthRef): number {
  return new Date(Date.UTC(ref.year, ref.month + 1, 0)).getUTCDate();
}

export function compareMonth(a: MonthRef, b: MonthRef): number {
  return a.year === b.year ? a.month - b.month : a.year - b.year;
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

function bookingRows(bookings: BookingDoc[]): AnalyticsBookingRow[] {
  return bookings.map((booking) => ({
    createdAt: booking.createdAt,
    paid: Boolean(booking.payment),
    amount: booking.totalPrices.amount,
  }));
}

/**
 * Month report from booking `createdAt` (UTC).
 * Average uses days elapsed in the current month, otherwise days in the month.
 * Projected bookings and projected revenue are the run-rate for the month.
 * Past months equal the actual count and paid revenue. Future months are 0.
 */
export function monthReport(bookings: AnalyticsBookingRow[], ref: MonthRef, now = new Date()): MonthReport {
  const daysInMonth = daysInUtcMonth(ref);
  const startIso = new Date(Date.UTC(ref.year, ref.month, 1)).toISOString();
  const endIso = new Date(Date.UTC(ref.year, ref.month + 1, 1)).toISOString();
  const days: DayBookings[] = Array.from({ length: daysInMonth }, (_, index) => ({
    day: index + 1,
    bookings: 0,
    revenue: 0,
  }));
  let bookingsInMonth = 0;
  let totalRevenue = 0;
  for (const booking of bookings) {
    if (!inMonth(booking.createdAt, startIso, endIso)) continue;
    bookingsInMonth += 1;
    if (booking.paid) totalRevenue += booking.amount;
    const day = new Date(booking.createdAt).getUTCDate();
    const slot = days[day - 1];
    if (slot) {
      slot.bookings += 1;
      if (booking.paid) slot.revenue += booking.amount;
    }
  }
  const current = utcMonthRef(now);
  const relation = compareMonth(ref, current);
  const elapsed =
    relation > 0 ? 0 : relation < 0 ? daysInMonth : Math.min(daysInMonth, Math.max(1, now.getUTCDate()));
  const averageBookingsPerDay = elapsed === 0 ? 0 : bookingsInMonth / elapsed;
  const projectedBookingsAmount =
    relation > 0 ? 0 : relation < 0 ? bookingsInMonth : Math.round(averageBookingsPerDay * daysInMonth);
  const projectedRevenueAmount =
    relation > 0 ? 0 : relation < 0 ? totalRevenue : Math.round((totalRevenue / elapsed) * daysInMonth);
  let peakDay: number | null = null;
  let peakBookings = 0;
  let peakRevenue = 0;
  for (const row of days) {
    if (row.bookings > peakBookings) peakBookings = row.bookings;
    if (row.revenue > peakRevenue) {
      peakRevenue = row.revenue;
      peakDay = row.day;
    }
  }
  return {
    year: ref.year,
    month: ref.month,
    monthLabel: monthLabel(ref),
    daysInMonth,
    bookingsInMonth,
    totalRevenue,
    averageBookingsPerDay,
    projectedBookingsAmount,
    projectedRevenueAmount,
    days,
    peakDay,
    peakBookings,
    peakRevenue,
  };
}

export function bookedRevenueAmount(amount: number): string {
  return `₹${amount}`;
}

export function dayHoverLabel(ref: MonthRef, day: number, revenue: number, bookings: number): string {
  const weekday = new Date(Date.UTC(ref.year, ref.month, day)).toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
  return `${weekday}, Day ${day}: ${bookedRevenueAmount(revenue)} - ${bookings} Bookings`;
}

export function monthMetricValue(id: MonthMetricId, report: MonthReport): string {
  if (id === "Bookings") return String(report.bookingsInMonth);
  if (id === "Total Revenue") return bookedRevenueAmount(report.totalRevenue);
  if (id === "Avg Bookings") {
    const value = report.averageBookingsPerDay;
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }
  if (id === "Proj Bookings") return String(report.projectedBookingsAmount);
  return bookedRevenueAmount(report.projectedRevenueAmount);
}

export async function loadAnalytics(): Promise<AnalyticsSnapshot> {
  const { startIso, endIso } = utcMonthWindow();
  const [collections, bookingSnap] = await Promise.all([
    Promise.all(
      analyticsCollections.map(async (id) => {
        try {
          return { id, value: await countCollection(id) };
        } catch {
          return { id, value: null };
        }
      }),
    ),
    getDocs(collection(getFirebaseFirestore(), "bookings")),
  ]);
  const bookings = bookingSnap.docs.flatMap((row) => {
    const booking = bookingFromSnap(row.id, row.data() as Record<string, unknown>);
    return booking ? [booking] : [];
  });
  return {
    collections,
    money: moneyFrom(bookings, startIso, endIso),
    bookings: bookingRows(bookings),
  };
}
