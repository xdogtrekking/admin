"use client";

import type { ReactNode } from "react";
import { BookingsHost } from "@/components/bookings/BookingsHost";
import { CatalogNav, CatalogNavMain, CatalogNavShell } from "@/components/catalog/CatalogNav";
import { CatalogFormHold } from "@/components/catalog/shared/CatalogFormHold";
import { CatalogListPending } from "@/components/catalog/shared/CatalogListPending";
import { StaffShell, useStaffGate } from "@/components/StaffShell";
import { ShimmerBlock } from "@/components/Shimmer";
import { openAppPath, useAppPath } from "@/lib/appPath";
import { bookingsDetailPath, bookingsListPath } from "@/lib/bookings";
import { openCustomerList, recordIdInPath } from "@/lib/customerRoute";
import { catalogFormTitle, catalogTitles, openCatalogList, readCatalogRoute } from "@/lib/catalog/routes";

function portalPath(path: string): boolean {
  if (path === "/dashboard" || path === "/analytics" || path === "/bookings" || path.startsWith("/bookings/") || path === "/today") return true;
  if (path === "/customers" || path.startsWith("/customers/")) return true;
  if (path === "/roles" || path.startsWith("/roles/")) return true;
  return readCatalogRoute(path) !== null;
}

function ChromeBody({ path, children }: { path: string; children: ReactNode }) {
  const gate = useStaffGate();
  const catalog = readCatalogRoute(path);
  const pending = gate === "pending";

  if (path === "/bookings" || path.startsWith("/bookings/")) {
    if (pending) return <ShimmerBlock />;
    return <BookingsHost path={path} />;
  }

  if (!catalog) {
    if (pending) return <ShimmerBlock />;
    return children;
  }

  return (
    <CatalogNavShell pending={pending}>
      <CatalogNav tab={catalog.kind} />
      <CatalogNavMain>
        {pending ? (
          catalog.mode === "list" ? (
            <CatalogListPending kind={catalog.kind} />
          ) : (
            <CatalogFormHold title={catalogFormTitle(catalog)} />
          )
        ) : (
          children
        )}
      </CatalogNavMain>
    </CatalogNavShell>
  );
}

/** Shared header and catalogue nav. Page changes replace only the content slot. */
export function PortalChrome({ children }: { children: ReactNode }) {
  const path = useAppPath();
  if (!portalPath(path)) return children;

  const catalog = readCatalogRoute(path);
  if (catalog) {
    const form = catalog.mode !== "list";
    return (
      <StaffShell
        title={catalogTitles[catalog.kind]}
        back={!form}
        onBack={form ? () => openCatalogList(catalog.kind) : undefined}
        backLabel={catalogTitles[catalog.kind]}
        staffOnly
      >
        <ChromeBody path={path}>{children}</ChromeBody>
      </StaffShell>
    );
  }

  if (path === "/customers" || path.startsWith("/customers/")) {
    const id = recordIdInPath(`${path}/`, "customers") ?? (path.startsWith("/customers/") ? path.slice("/customers/".length) : null);
    const detail = Boolean(id);
    return (
      <StaffShell
        title={detail ? "Customer" : "Customers"}
        back={!detail}
        onBack={detail ? () => openCustomerList("customers") : undefined}
        backLabel="Customers"
        staffOnly
      >
        <ChromeBody path={path}>{children}</ChromeBody>
      </StaffShell>
    );
  }

  if (path === "/roles" || path.startsWith("/roles/")) {
    const detail = path.startsWith("/roles/");
    return (
      <StaffShell
        title={detail ? "Role" : "Roles"}
        back={!detail}
        onBack={detail ? () => openCustomerList("roles") : undefined}
        backLabel="Roles"
        staffOnly
      >
        <ChromeBody path={path}>{children}</ChromeBody>
      </StaffShell>
    );
  }

  const bookingNew = path === "/bookings/new";
  const bookingStatuses = path === "/bookings/statuses";
  const bookingAudits = path.startsWith("/bookings/") && path.endsWith("/audits");
  const bookingDesk = path === "/bookings" || path.startsWith("/bookings/");
  const bookingDetail = bookingDesk && !bookingNew && !bookingStatuses && !bookingAudits && path !== "/bookings";
  const bookingLeaf = bookingNew || bookingDetail || bookingStatuses || bookingAudits;
  const auditsBookingId = bookingAudits ? path.slice("/bookings/".length, -"/audits".length) : "";
  const title =
    path === "/analytics"
      ? "Analytics"
      : path === "/today"
        ? "Today"
        : bookingDesk
          ? bookingNew
            ? "New booking"
            : bookingStatuses
              ? "Booking statuses"
              : bookingAudits
                ? "Audit Events"
                : bookingDetail
                  ? "Booking"
                  : "Bookings"
          : "Dashboard";
  return (
    <StaffShell
      title={title}
      back={bookingDesk ? !bookingLeaf : path !== "/dashboard"}
      onBack={
        bookingAudits && auditsBookingId
          ? () => openAppPath(bookingsDetailPath(auditsBookingId))
          : bookingLeaf
            ? () => openAppPath(bookingsListPath())
            : undefined
      }
      backLabel={bookingAudits ? "Booking" : bookingLeaf ? "Bookings" : undefined}
      staffOnly={path !== "/dashboard"}
    >
      <ChromeBody path={path}>{children}</ChromeBody>
    </StaffShell>
  );
}
