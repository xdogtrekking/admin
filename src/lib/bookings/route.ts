import { isCatalogId } from "@/lib/catalog";
import type { OfflineSource } from "./types";

export type BookingsRoute =
  | { mode: "list" }
  | { mode: "new"; source: OfflineSource; customerId: string };

function pathOnly(pathname: string): string {
  let path = pathname.split("?")[0] ?? pathname;
  if (path === "/admin" || path.startsWith("/admin/")) path = path.slice("/admin".length) || "/";
  if (path.length > 1) path = path.replace(/\/+$/, "");
  return path || "/";
}

/** List vs new-booking. `source` and `customerId` come from the query string. */
export function readBookingsRoute(pathname: string, search = ""): BookingsRoute {
  const path = pathOnly(pathname);
  if (path !== "/bookings/new") return { mode: "list" };
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const source: OfflineSource = params.get("source") === "cart" ? "cart" : "bookings";
  const raw = params.get("customerId") ?? "";
  return { mode: "new", source, customerId: isCatalogId(raw) ? raw : "" };
}

export function bookingsListPath(): string {
  return "/bookings/";
}

export function bookingsCreatePath(source: OfflineSource, customerId?: string): string {
  const params = new URLSearchParams({ source });
  if (source === "cart" && customerId) params.set("customerId", customerId);
  return `/bookings/new/?${params.toString()}`;
}
