"use client";

import { BookingsPanel } from "@/components/bookings/BookingsPanel";
import { UntilReady } from "@/components/StaffShell";

export default function BookingsPage() {
  return (
    <UntilReady>
      <BookingsPanel />
    </UntilReady>
  );
}
