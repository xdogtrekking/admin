import { isIsoDate, parseIso } from "@/lib/deskDate";

/** Booking timestamps are calendar dates stored as UTC midnight, same as the locked schema samples. */
export function calendarDateToBookingIso(date: string): string {
  return `${date}T00:00:00.000Z`;
}

export function bookingIsoToCalendarDate(iso: string): string {
  return iso.slice(0, 10);
}

export function daysBetween(start: string, end: string): number | null {
  if (!isIsoDate(start) || !isIsoDate(end)) return null;
  const ms = parseIso(end).getTime() - parseIso(start).getTime();
  if (ms <= 0) return null;
  return Math.round(ms / 86_400_000);
}
