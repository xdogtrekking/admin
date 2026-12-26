"use client";

import { rupees, type BookingDoc } from "@/lib/bookings";
import styles from "./bookings.module.css";

export function BookingLifecycle({ booking }: { booking: BookingDoc }) {
  const showRefund = booking.status === "cancelled" || Boolean(booking.refund);
  if (booking.type !== "offline" || !showRefund) return null;

  return (
    <section className={styles.section} id="cancel_refund">
      <h3 className={styles.sectionTitle}>Cancel & refund</h3>
      <p className={styles.hitMeta}>
        {booking.refund ? `Refund ${rupees(booking.refund.amount)}` : "No refund"}
      </p>
      {booking.refund?.externalId ? <p className={styles.hitMeta}>{booking.refund.externalId}</p> : null}
    </section>
  );
}
