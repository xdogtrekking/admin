import { isIsoDate, parseIso } from "@/lib/deskDate";

/** Booking timestamps are calendar dates stored as UTC midnight, same as the locked schema samples. */
export function calendarDateToBookingIso(date: string): string {
  return `${date}T00:00:00.000Z`;
}

export function bookingIsoToCalendarDate(iso: string): string {
  return iso.slice(0, 10);
}

export function bookingDay(iso: string): string {
  return iso ? iso.slice(0, 10) : "—";
}

export function daysBetween(start: string, end: string): number | null {
  return rentalDays(start, end);
}

/**
 * Rental length is the calendar days from delivery to pickup.
 * Same convention as the storefront picker: the same date is a 1-day rental.
 */
export function rentalDays(start: string, end: string): number | null {
  if (!isIsoDate(start) || !isIsoDate(end) || end < start) return null;
  const ms = parseIso(end).getTime() - parseIso(start).getTime();
  const days = Math.round(ms / 86_400_000);
  if (days === 0) return 1;
  return days >= 1 ? days : null;
}

/** Longest rental the date picker accepts. Pickup on start + 90 days is a 90-day rental. */
export const MAX_RENTAL_DAYS = 90;

export function rentalWithinLimit(start: string, end: string): boolean {
  const days = rentalDays(start, end);
  return days != null && days <= MAX_RENTAL_DAYS;
}

/** After a delivery day is chosen, a pickup day must stay inside the 90-day window in either direction. */
export function rentalDayAllowed(anchor: string, day: string): boolean {
  if (!anchor || !day || day === anchor) return true;
  return day < anchor ? rentalWithinLimit(day, anchor) : rentalWithinLimit(anchor, day);
}
