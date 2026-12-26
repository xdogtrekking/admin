import { isIsoDate, parseIso } from "@/lib/deskDate";

/** Booking timestamps are shop calendar dates and clock times stored as UTC, same date convention as the locked schema samples. */
export function calendarDateToBookingIso(date: string, time = "00:00"): string {
  return `${date}T${time}:00.000Z`;
}

export function bookingIsoToCalendarDate(iso: string): string {
  return iso.slice(0, 10);
}

export function bookingDay(iso: string): string {
  return iso ? iso.slice(0, 10) : "—";
}

export function bookingTime(iso: string): string {
  const time = iso.slice(11, 16);
  return /^\d{2}:\d{2}$/.test(time) ? time : "";
}

/** Date and clock time from the stored booking timestamp. */
export function bookingWhen(iso: string): string {
  if (!iso) return "—";
  const day = bookingDay(iso);
  const time = bookingTime(iso);
  return time ? `${day} ${time}` : day;
}

export const BOOKING_TIMES = Array.from({ length: 48 }, (_, index) => {
  const hour = String(Math.floor(index / 2)).padStart(2, "0");
  const minute = index % 2 === 0 ? "00" : "30";
  return `${hour}:${minute}`;
});

export function isBookingTime(value: string): boolean {
  return BOOKING_TIMES.includes(value);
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
