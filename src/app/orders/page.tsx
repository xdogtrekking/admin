"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Old staff path. The desk lives at /bookings/. */
export default function OrdersRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/bookings/");
  }, [router]);
  return null;
}
