"use client";

import { useEffect, useState } from "react";
import { useAppPath } from "@/lib/appPath";
import { readBookingsRoute, type BookingsRoute } from "@/lib/bookings/route";
import { ShimmerBlock } from "@/components/Shimmer";
import { UntilReady } from "@/components/StaffShell";
import { BookingForm } from "./BookingForm";
import { BookingsPanel } from "./BookingsPanel";

function useBookingsRoute(): BookingsRoute | null {
  const path = useAppPath();
  const [route, setRoute] = useState<BookingsRoute | null>(null);

  useEffect(() => {
    const read = () => setRoute(readBookingsRoute(path, window.location.search));
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("xdog-route", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("xdog-route", read);
    };
  }, [path]);

  return route;
}

/** One bookings surface. The URL chooses the list or the pending-create form. */
export function BookingsHost() {
  const route = useBookingsRoute();
  return (
    <UntilReady>
      {!route ? (
        <ShimmerBlock />
      ) : route.mode === "new" ? (
        <BookingForm key={`${route.source}:${route.customerId}`} source={route.source} customerId={route.customerId} />
      ) : (
        <BookingsPanel />
      )}
    </UntilReady>
  );
}
