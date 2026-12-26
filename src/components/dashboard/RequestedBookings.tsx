import { openAppPath } from "@/lib/appPath";
import { bookingWhen, bookingsDetailPath, handoverEndName, handoverStartName, rupees, type BookingDoc } from "@/lib/bookings";
import { Shimmer } from "@/components/Shimmer";
import { BookingStatusIcon } from "@/components/bookings/BookingStatus";
import list from "@/components/bookings/bookings.module.css";
import styles from "@/app/dashboard/page.module.css";

/** Same stand-in as the bookings list. Six is UNVERIFIED in docs style.md. */
const shimmerRows = 6;

const heads = ["ID", "Customer", "Type", "Status", "Delivery", "Pickup", "Days", "Total"] as const;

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
              <Shimmer width="50%" />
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
                <span>
                  <span className={list.cellLabel}>Customer</span>
                  {names[row.customerId] || row.customerId}
                </span>
                <span>
                  <span className={list.cellLabel}>Type</span>
                  {row.type}
                </span>
                <span className={list.statusMark} data-status={row.status}>
                  <BookingStatusIcon status={row.status} />
                  <span className={list.cellLabel}>Status</span>
                  <span>{row.status}</span>
                </span>
                <span>
                  <span className={list.cellLabel}>{handoverStartName(row.handover)}</span>
                  {bookingWhen(row.deliveryDate)}
                </span>
                <span>
                  <span className={list.cellLabel}>{handoverEndName(row.handover)}</span>
                  {bookingWhen(row.pickupDate)}
                </span>
                <span>
                  <span className={list.cellLabel}>Days</span>
                  {row.days}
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
