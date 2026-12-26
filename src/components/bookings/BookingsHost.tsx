"use client";

import { useEffect, useState } from "react";
import { replaceAppPath, useAppPath } from "@/lib/appPath";
import { bookingsDetailPath, legacyAuditEventsSection, readBookingsRoute } from "@/lib/bookings/route";
import { ShimmerBlock } from "@/components/Shimmer";
import { UntilReady } from "@/components/StaffShell";
import { BookingDetail } from "./BookingDetail";
import { BookingForm } from "./BookingForm";
import { BookingStatusGuide } from "./BookingStatusGuide";
import { BookingsPanel } from "./BookingsPanel";

/** One bookings surface. The URL chooses the list or the pending-create form. */
export function BookingsHost({ path: pathProp }: { path?: string } = {}) {
  const hookedPath = useAppPath();
  const path = pathProp ?? hookedPath;
  const [search, setSearch] = useState<string | null>(() =>
    typeof window === "undefined" ? null : window.location.search,
  );

  useEffect(() => {
    const read = () => setSearch(window.location.search);
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("xdog-route", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("xdog-route", read);
    };
  }, [path]);

  const route = search == null ? null : readBookingsRoute(path, search);
  const fromAudits = route?.mode === "detail" && route.fromAudits;
  const detailId = route?.mode === "detail" ? route.id : "";
  const legacyEvents = route?.mode === "detail" && search != null && legacyAuditEventsSection(search);

  useEffect(() => {
    if (!detailId) return;
    if (!fromAudits && !legacyEvents) return;
    replaceAppPath(bookingsDetailPath(detailId, "events"));
  }, [fromAudits, legacyEvents, detailId]);

  return (
    <UntilReady>
      {!route ? (
        <ShimmerBlock />
      ) : route.mode === "new" ? (
        <BookingForm key={`${route.source}:${route.customerId}`} source={route.source} customerId={route.customerId} />
      ) : route.mode === "detail" ? (
        <BookingDetail key={route.id} id={route.id} section={route.section} />
      ) : route.mode === "statuses" ? (
        <BookingStatusGuide key={`${route.status}:${route.type}`} status={route.status} type={route.type} />
      ) : (
        <BookingsPanel />
      )}
    </UntilReady>
  );
}
