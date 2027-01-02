import { type BookingDoc } from "@/lib/bookings";
import { DashboardBookingHold, DashboardBookingTable } from "@/components/dashboard/DashboardBookingTable";
import styles from "@/app/dashboard/page.module.css";

/** One hold row. Count is unknown until requested bookings load. */
const shimmerRows = 1;

export function RequestedBookings({
  rows,
  names,
  holding,
}: {
  rows: BookingDoc[];
  names: Record<string, string>;
  holding: boolean;
}) {
  const requested = rows.filter((row) => row.status === "requested");
  return (
    <section className={styles.requested} aria-labelledby="requested-bookings" aria-busy={holding ? "true" : undefined}>
      <h2 id="requested-bookings" className={styles.boardTitle}>
        Requested
        {holding ? null : <span className={styles.count}>{requested.length}</span>}
      </h2>
      {holding ? (
        <DashboardBookingHold rows={shimmerRows} />
      ) : requested.length === 0 ? (
        <p className={styles.empty}>No requested bookings.</p>
      ) : (
        <DashboardBookingTable
          rows={requested.map((booking) => ({
            booking,
            name: names[booking.customerId] || booking.customerId,
          }))}
        />
      )}
    </section>
  );
}
