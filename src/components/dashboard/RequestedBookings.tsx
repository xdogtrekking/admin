import { openAppPath } from "@/lib/appPath";
import { bookingDays, bookingPickupDate, bookingTableWhen, bookingsDetailPath, handoverEndName, handoverLabel, handoverStartName, isBuyBooking, rupees, type BookingDoc } from "@/lib/bookings";
import { Shimmer } from "@/components/Shimmer";
import list from "@/components/bookings/bookings.module.css";
import styles from "@/app/dashboard/page.module.css";

/** One hold row. Count is unknown until requested bookings load. */
const shimmerRows = 1;

const heads = ["ID", "Customer", "Handover", "Status", "Delivery", "Pickup", "Days", "Total"] as const;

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
      {holding ? <RequestedHold /> : requested.length === 0 ? <p className={styles.empty}>No requested bookings.</p> : <RequestedTable rows={requested} names={names} />}
    </section>
  );
}

function RequestedHold() {
  return (
    <div className={list.listTable} aria-hidden="true">
      <div className={list.listHead}>
        {heads.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul className={list.listRows}>
        {Array.from({ length: shimmerRows }, (_, index) => (
          <li key={index}>
            <div className={list.listRow}>
              <Shimmer width="70%" />
              <Shimmer width="80%" />
              <Shimmer width="72%" />
              <Shimmer width="60%" />
              <Shimmer width="64%" />
              <Shimmer width="64%" />
              <Shimmer width="36%" />
              <Shimmer width="48%" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RequestedTable({ rows, names }: { rows: BookingDoc[]; names: Record<string, string> }) {
  return (
    <div className={list.listTable}>
      <div className={list.listHead}>
        {heads.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul className={list.listRows}>
        {rows.map((row) => (
          <li key={row.id}>
            <div className={list.listRow}>
              <button type="button" className={list.listOpen} onClick={() => openAppPath(bookingsDetailPath(row.id))}>
                <span className={list.listId}>
                  <span className={list.cellLabel}>ID</span>
                  {row.id}
                </span>
                <span className={list.listClip}>
                  <span className={list.cellLabel}>Customer</span>
                  {names[row.customerId] || row.customerId}
                </span>
                <span>
                  <span className={list.cellLabel}>Handover</span>
                  {handoverLabel(row.handover)}
                </span>
                <span>
                  <span className={list.cellLabel}>Status</span>
                  <span className={list.statusPill} data-status={row.status}>
                    {row.status}
                  </span>
                </span>
                <span className={list.listWhen}>
                  <span className={list.cellLabel}>{handoverStartName(row.handover)}</span>
                  {bookingTableWhen(row.deliveryDate)}
                </span>
                <span className={list.listWhen}>
                  <span className={list.cellLabel}>{handoverEndName(row.handover)}</span>
                  {isBuyBooking(row) ? "—" : bookingTableWhen(bookingPickupDate(row))}
                </span>
                <span>
                  <span className={list.cellLabel}>Days</span>
                  {bookingDays(row) ?? "—"}
                </span>
                <span>
                  <span className={list.cellLabel}>Total</span>
                  {rupees(row.totalPrices.amount)}
                </span>
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
