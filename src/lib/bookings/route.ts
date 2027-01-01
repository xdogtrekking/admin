import { isCatalogId } from "@/lib/catalog";
import { BOOKING_STATUSES, BOOKING_TYPES, type BookingStatus, type BookingType, type OfflineSource } from "./types";

export const BOOKING_SECTIONS = [
  "dates",
  "customer",
  "products",
  "breakdown",
  "delivery_pickup",
  "payment",
  "cancel_refund",
  "invoice",
  "events",
] as const;

export type BookingSectionId = (typeof BOOKING_SECTIONS)[number];

export type BookingsRoute =
  | { mode: "list" }
  | { mode: "new"; source: OfflineSource; customerId: string }
  | { mode: "statuses"; status: BookingStatus | ""; type: BookingType | "" }
  | { mode: "detail"; id: string; section: BookingSectionId | ""; fromAudits: boolean };

function queryParams(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
}

function asBookingStatus(value: string | null): BookingStatus | "" {
  return BOOKING_STATUSES.includes(value as BookingStatus) ? (value as BookingStatus) : "";
}

function asBookingType(value: string | null): BookingType | "" {
  return BOOKING_TYPES.includes(value as BookingType) ? (value as BookingType) : "";
}

export function asBookingSection(value: string | null): BookingSectionId | "" {
  if (value === "audit_events") return "events";
  if (value === "prices_total" || value === "total") return "breakdown";
  return BOOKING_SECTIONS.includes(value as BookingSectionId) ? (value as BookingSectionId) : "";
}

/** Old Audit Events query. The desk now uses section=events. */
export function legacyAuditEventsSection(search: string): boolean {
  return queryParams(search).get("section") === "audit_events";
}

function pathOnly(pathname: string): string {
  let path = pathname.split("?")[0] ?? pathname;
  if (path === "/admin" || path.startsWith("/admin/")) path = path.slice("/admin".length) || "/";
  if (path.length > 1) path = path.replace(/\/+$/, "");
  return path || "/";
}

/** List vs new-booking vs one booking. `source`, `customerId`, and `section` come from the query string. */
export function readBookingsRoute(pathname: string, search = ""): BookingsRoute {
  const path = pathOnly(pathname);
  if (path === "/bookings/new") {
    const params = queryParams(search);
    const source: OfflineSource = params.get("source") === "cart" ? "cart" : "bookings";
    const raw = params.get("customerId") ?? "";
    return { mode: "new", source, customerId: isCatalogId(raw) ? raw : "" };
  }
  if (path === "/bookings/statuses") {
    const params = queryParams(search);
    return { mode: "statuses", status: asBookingStatus(params.get("status")), type: asBookingType(params.get("type")) };
  }
  if (path.startsWith("/bookings/")) {
    const rest = path.slice("/bookings/".length);
    const audits = rest.match(/^([^/]+)\/audits$/);
    if (audits && isCatalogId(audits[1])) {
      return { mode: "detail", id: audits[1], section: "events", fromAudits: true };
    }
    if (rest && !rest.includes("/") && isCatalogId(rest)) {
      return { mode: "detail", id: rest, section: asBookingSection(queryParams(search).get("section")), fromAudits: false };
    }
  }
  return { mode: "list" };
}

export function bookingsListPath(): string {
  return "/bookings/";
}

export function bookingsDetailPath(id: string, section?: BookingSectionId): string {
  const path = `/bookings/${encodeURIComponent(id)}/`;
  return section ? `${path}?section=${section}` : path;
}

/** Old audits URL. Opens the booking desk on Events. */
export function bookingsAuditsPath(id: string): string {
  return bookingsDetailPath(id, "events");
}

export function bookingsCreatePath(source: OfflineSource, customerId?: string): string {
  const params = new URLSearchParams({ source });
  if (source === "cart" && customerId) params.set("customerId", customerId);
  return `/bookings/new/?${params.toString()}`;
}

export function bookingsStatusesPath(status?: BookingStatus, type?: BookingType): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (type) params.set("type", type);
  const query = params.toString();
  return query ? `/bookings/statuses/?${query}` : "/bookings/statuses/";
}
