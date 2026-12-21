"use client";

import { BookingForm } from "@/components/bookings/BookingForm";
import { UntilReady } from "@/components/StaffShell";

export default function NewBookingPage() {
  return (
    <UntilReady>
      <BookingForm />
    </UntilReady>
  );
}
