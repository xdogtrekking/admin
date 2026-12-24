import { isCatalogId } from "@/lib/catalog";
import type { OfflineSource } from "./types";

export type BookingsRoute =
  | { mode: "list" }
  | { mode: "new"; source: OfflineSource; customerId: string }
  | { mode: "statuses" }
  | { mode: "detail"; id: string };

function pathOnly(pathname: string): string {
  let path = pathname.split("?")[0] ?? pathname;
  if (path === "/admin" || path.startsWith("/admin/")) path = path.slice("/admin".length) || "/";
  if (path.length > 1) path = path.replace(/\/+$/, "");
  return path || "/";
}

/** List vs new-booking vs one booking. `source` and `customerId` come from the query string. */
export function readBookingsRoute(pathname: string, search = ""): BookingsRoute {
  const path = pathOnly(pathname);
  if (path === "/bookings/new") {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    const source: OfflineSource = params.get("source") === "cart" ? "cart" : "bookings";
    const raw = params.get("customerId") ?? "";
    return { mode: "new", source, customerId: isCatalogId(raw) ? raw : "" };
  }
  if (path === "/bookings/statuses") return { mode: "statuses" };
  if (path.startsWith("/bookings/")) {
    const id = path.slice("/bookings/".length);
    if (id && !id.includes("/") && isCatalogId(id)) return { mode: "detail", id };
  }
  return { mode: "list" };
}

export function bookingsListPath(): string {
  return "/bookings/";
}

export function bookingsDetailPath(id: string): string {
  return `/bookings/${encodeURIComponent(id)}/`;
}

export function bookingsCreatePath(source: OfflineSource, customerId?: string): string {
  const params = new URLSearchParams({ source });
  if (source === "cart" && customerId) params.set("customerId", customerId);
  return `/bookings/new/?${params.toString()}`;
}

export function bookingsStatusesPath(): string {
  return "/bookings/statuses/";
}
