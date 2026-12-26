import { siteConfig } from "@/config/site";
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

/** Date-only stamps use midnight. A real handover clock is kept. */
export function bookingHandoverTime(iso: string): string {
  const time = bookingTime(iso);
  return time && time !== "00:00" ? time : "";
}

/** Date and clock time from the stored booking timestamp. Midnight stays date-only. */
export function bookingWhen(iso: string): string {
  if (!iso) return "—";
  const day = bookingDay(iso);
  const time = bookingHandoverTime(iso);
  return time ? `${day} ${bookingTimeLabel(time)}` : day;
}

function ordinalDay(day: number): string {
  const teen = day % 100;
  if (teen >= 11 && teen <= 13) return `${day}th`;
  if (day % 10 === 1) return `${day}st`;
  if (day % 10 === 2) return `${day}nd`;
  if (day % 10 === 3) return `${day}rd`;
  return `${day}th`;
}

/** Table datetime: 27th Dec, 10:00 AM. Midnight stays date-only. */
export function bookingTableWhen(iso: string): string {
  if (!iso) return "—";
  const day = bookingDeskDate(iso);
  if (day === "—") return "—";
  const time = bookingHandoverTime(iso);
  return time ? `${day}, ${bookingTimeLabel(time)}` : day;
}

/** Desk date boxes: ordinal day and short month, no year or clock. */
export function bookingDeskDate(value: string): string {
  if (!value) return "—";
  const day = value.slice(0, 10);
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return "—";
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "short" }).format(new Date(year, month - 1, date));
  return `${ordinalDay(date)} ${monthLabel.replace(".", "")}`;
}

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

function clockMinutes(value: string): number | null {
  const match = value.match(CLOCK);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function clockFromMinutes(total: number): string {
  const hour = String(Math.floor(total / 60)).padStart(2, "0");
  const minute = String(total % 60).padStart(2, "0");
  return `${hour}:${minute}`;
}

/** Half-hour slots from office open through close. Shop clock is stored as the UTC label. */
export const BOOKING_TIMES = (() => {
  const start = clockMinutes(siteConfig.officeHours.open);
  const end = clockMinutes(siteConfig.officeHours.close);
  if (start == null || end == null || end < start) return [];
  const times: string[] = [];
  for (let minutes = start; minutes <= end; minutes += 30) {
    times.push(clockFromMinutes(minutes));
  }
  return times;
})();

export function isBookingTime(value: string): boolean {
  return BOOKING_TIMES.includes(value);
}

export function bookingTimeOptions(current: string): string[] {
  if (current && !BOOKING_TIMES.includes(current)) return [current, ...BOOKING_TIMES];
  return BOOKING_TIMES;
}

/** 12-hour label for a stored shop clock, e.g. 9:00 AM. */
export function bookingTimeLabel(time: string): string {
  const minutes = clockMinutes(time);
  if (minutes == null) return time;
  const hour24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function bookingHoursRangeLabel(): string {
  return `${bookingTimeLabel(siteConfig.officeHours.open)} to ${bookingTimeLabel(siteConfig.officeHours.close)}`;
}

/** Real UTC stamps shown on the shop clock, 12-hour, with no zone label. */
export function shopWhen(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    const date = bookingDeskDate(iso);
    const time = iso.slice(11, 16);
    return time ? `${date}, ${bookingTimeLabel(time)}` : date;
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: siteConfig.officeHours.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(parsed);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const day = bookingDeskDate(`${value("year")}-${value("month")}-${value("day")}`);
  const time = bookingTimeLabel(`${value("hour")}:${value("minute")}`);
  return day === "—" ? time : `${day}, ${time}`;
}

/** Typing 930 matches 9:30 AM and 9:30 PM. Also matches 09:30 and the 12-hour label. */
export function bookingTimeMatches(time: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const label = bookingTimeLabel(time).toLowerCase();
  if (label.includes(needle) || time === needle || time.startsWith(needle)) return true;
  const digits = needle.replace(/\D/g, "");
  if (!digits) return false;
  const hour24 = time.replace(":", "");
  const hour12 = label.replace(/\D/g, "");
  return hour24.startsWith(digits) || hour12.startsWith(digits) || hour24.replace(/^0/, "").startsWith(digits);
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
