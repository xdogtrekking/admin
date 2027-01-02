import { openAppPath } from "@/lib/appPath";
import {
  bookingDays,
  bookingPickupDate,
  bookingTableWhen,
  bookingsDetailPath,
  handoverEndName,
  handoverLabel,
  handoverStartName,
  isBuyBooking,
  rupees,
  type BookingDoc,
} from "@/lib/bookings";
import { Shimmer } from "@/components/Shimmer";
import list from "@/components/bookings/bookings.module.css";
import styles from "@/app/dashboard/page.module.css";

export const dashboardBookingHeads = ["ID", "Customer", "Handover", "Status", "Delivery", "Pickup", "Days", "Total"] as const;

export type DashboardBookingRow = {
  booking: BookingDoc;
  name: string;
  kind?: string;
  tag?: string;
  urgency?: "plenty" | "moderate" | "little" | "normal";
};

export function DashboardBookingHold({
  rows,
  framed,
}: {
  rows: number;
  framed?: boolean;
}) {
  return (
    <div className={framed ? `${list.listTable} ${styles.boardTable}` : list.listTable} aria-hidden="true">
      <div className={list.listHead}>
        {dashboardBookingHeads.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul className={list.listRows}>
        {Array.from({ length: rows }, (_, index) => (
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

export function DashboardBookingTable({
  rows,
  framed,
}: {
  rows: DashboardBookingRow[];
  framed?: boolean;
}) {
  return (
    <div className={framed ? `${list.listTable} ${styles.boardTable}` : list.listTable}>
      <div className={list.listHead}>
        {dashboardBookingHeads.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul className={list.listRows}>
        {rows.map((row) => (
          <li key={row.booking.id}>
            <div className={list.listRow}>
              <button type="button" className={list.listOpen} onClick={() => openAppPath(bookingsDetailPath(row.booking.id))}>
                <span className={list.listId}>
                  <span className={list.cellLabel}>ID</span>
                  {row.booking.id}
                </span>
                <span className={list.listClip}>
                  <span className={list.cellLabel}>Customer</span>
                  {row.name}
                </span>
                <span>
                  <span className={list.cellLabel}>Handover</span>
                  {handoverLabel(row.booking.handover)}
                </span>
                <span>
                  <span className={list.cellLabel}>Status</span>
                  <span className={styles.boardStatus}>
                    <span className={list.statusPill} data-status={row.booking.status}>
                      {row.booking.status}
                    </span>
                    {row.kind ? <span>{row.kind}</span> : null}
                    {row.tag ? (
                      <span className={styles.tag} data-urgency={row.urgency}>
                        {row.tag}
                      </span>
                    ) : null}
                  </span>
                </span>
                <span className={list.listWhen}>
                  <span className={list.cellLabel}>{handoverStartName(row.booking.handover)}</span>
                  {bookingTableWhen(row.booking.deliveryDate)}
                </span>
                <span className={list.listWhen}>
                  <span className={list.cellLabel}>{handoverEndName(row.booking.handover)}</span>
                  {isBuyBooking(row.booking) ? "—" : bookingTableWhen(bookingPickupDate(row.booking))}
                </span>
                <span>
                  <span className={list.cellLabel}>Days</span>
                  {bookingDays(row.booking) ?? "—"}
                </span>
                <span>
                  <span className={list.cellLabel}>Total</span>
                  {rupees(row.booking.totalPrices.amount)}
                </span>
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
