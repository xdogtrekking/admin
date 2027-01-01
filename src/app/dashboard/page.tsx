"use client";

import { useEffect, useId, useState } from "react";
import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";
import { DayPicker } from "@/components/DayPicker";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/components/AuthProvider";
import { RequestedBookings } from "@/components/dashboard/RequestedBookings";
import { ModuleRail } from "@/components/nav";
import { Shimmer } from "@/components/Shimmer";
import { useStaffGate } from "@/components/StaffShell";
import { openAppPath } from "@/lib/appPath";
import {
  bookingDay,
  bookingFromData,
  bookingTime,
  bookingTableWhen,
  bookingsDetailPath,
  handoverEndName,
  handoverLabel,
  handoverStartName,
  isBuyBooking,
  type BookingDoc,
} from "@/lib/bookings";
import { getFirebaseFirestore } from "@/lib/firebase";
import { isRiderRole } from "@/lib/staffAccess";
import { dayHeading, localStamp, shiftIso, todayIso } from "@/lib/deskDate";
import styles from "./page.module.css";

type Urgency = "plenty" | "moderate" | "little" | "normal";

type BoardRow = {
  booking: BookingDoc;
  when: string;
  name: string;
  overdue: boolean;
  kind: string;
  urgency: Urgency;
};

export default function DashboardPage() {
  return <DashboardDesk />;
}

function bookingStamp(iso: string): string {
  const time = bookingTime(iso) || "00:00";
  return `${bookingDay(iso)}T${time}`;
}

function minutesUntil(stamp: string, nowStamp: string): number {
  const at = Date.parse(`${stamp}:00`);
  const now = Date.parse(`${nowStamp}:00`);
  if (Number.isNaN(at) || Number.isNaN(now)) return 0;
  return Math.round((at - now) / 60000);
}

/** Plenty is more than 4 hours, moderate is 1 to 4 hours, little is under 1 hour or overdue. Later days stay normal. */
function urgencyFor(iso: string, nowStamp: string, today: string): Urgency {
  if (bookingDay(iso) > today) return "normal";
  const left = minutesUntil(bookingStamp(iso), nowStamp);
  if (left <= 60) return "little";
  if (left <= 240) return "moderate";
  return "plenty";
}

function urgencyLabel(urgency: Urgency, left: number): string {
  if (urgency === "normal") return "";
  if (left < 0) return "Overdue";
  if (urgency === "little") return "Little time";
  if (urgency === "moderate") return "Moderate";
  return "Plenty";
}

function DashboardDesk() {
  const { user } = useAuth();
  const gate = useStaffGate();
  const [day, setDay] = useState(todayIso);
  const [role, setRole] = useState<string | null>(null);
  const [rows, setRows] = useState<BookingDoc[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [load, setLoad] = useState<"idle" | "loading" | "ready" | "denied" | "error">("idle");
  const [message, setMessage] = useState("");
  const [nowStamp, setNowStamp] = useState(localStamp);
  const rider = isRiderRole(role);
  const today = todayIso();

  useEffect(() => {
    if (gate !== "ready" || !user) return;
    let cancelled = false;
    void user.getIdTokenResult().then(
      (token) => {
        if (cancelled) return;
        setRole(typeof token.claims.role === "string" ? token.claims.role : "");
      },
      () => {
        if (!cancelled) setRole("");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [gate, user]);

  useEffect(() => {
    const tick = window.setInterval(() => setNowStamp(localStamp()), 60000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    if (gate !== "ready" || !user || role === null) return;
    let cancelled = false;
    async function loadBoard() {
      setLoad("loading");
      try {
        const snap = await getDocs(query(collection(getFirebaseFirestore(), "bookings"), orderBy("createdAt", "desc")));
        if (cancelled) return;
        const next = snap.docs.flatMap((row) => {
          const booking = bookingFromData(row.id, row.data() as Record<string, unknown>);
          return booking ? [booking] : [];
        });
        const labels: Record<string, string> = {};
        await Promise.all(
          [...new Set(next.map((row) => row.customerId))].map(async (customerId) => {
            try {
              const customer = await getDoc(doc(getFirebaseFirestore(), "customers", customerId));
              const billingName = customer.exists() ? customer.data().billingName : "";
              labels[customerId] = typeof billingName === "string" && billingName ? billingName : customerId;
            } catch {
              labels[customerId] = customerId;
            }
          }),
        );
        if (cancelled) return;
        setRows(next);
        setNames(labels);
        setMessage("");
        setLoad("ready");
      } catch (error) {
        if (cancelled) return;
        const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
        setLoad(code.includes("permission-denied") ? "denied" : "error");
        setMessage(code.includes("permission-denied") ? "This phone cannot read bookings." : "Could not load the day board.");
      }
    }
    void loadBoard();
    return () => {
      cancelled = true;
    };
  }, [gate, user, role]);

  const dateLabelId = useId();
  const heading = day ? dayHeading(day) : "Today";

  function move(days: number) {
    setDay((current) => shiftIso(current ?? todayIso(), days));
  }

  const deliveries = rows
    .filter((row) => row.status === "confirmed" && bookingDay(row.deliveryDate) === day)
    .sort((a, b) => bookingStamp(a.deliveryDate).localeCompare(bookingStamp(b.deliveryDate)))
    .map((booking) => toRow(booking, booking.deliveryDate, names, nowStamp, today));

  const pickups = rows
    .filter((row) => {
      if (isBuyBooking(row) || row.status !== "delivered") return false;
      if (bookingDay(row.pickupDate) === day) return true;
      return day === today && bookingStamp(row.pickupDate) < nowStamp;
    })
    .sort((a, b) => {
      if (isBuyBooking(a) || isBuyBooking(b)) return 0;
      return bookingStamp(a.pickupDate).localeCompare(bookingStamp(b.pickupDate));
    })
    .map((booking) => {
      if (isBuyBooking(booking)) return toRow(booking, booking.deliveryDate, names, nowStamp, today);
      return toRow(booking, booking.pickupDate, names, nowStamp, today, bookingStamp(booking.pickupDate) < nowStamp);
    });

  const listed = new Set([...deliveries, ...pickups].map((row) => row.booking.id));
  const incomplete = rows
    .flatMap((booking) => {
      if (listed.has(booking.id)) return [];
      if (booking.status === "confirmed" && bookingDay(booking.deliveryDate) < today) {
        return [toRow(booking, booking.deliveryDate, names, nowStamp, today, true, handoverStartName(booking.handover))];
      }
      if (isBuyBooking(booking)) {
        if (booking.status === "delivered" && bookingDay(booking.deliveryDate) < today) {
          return [toRow(booking, booking.deliveryDate, names, nowStamp, today, true, "Complete")];
        }
        return [];
      }
      if (booking.status === "delivered" && bookingDay(booking.pickupDate) < today) {
        return [toRow(booking, booking.pickupDate, names, nowStamp, today, true, handoverEndName(booking.handover))];
      }
      if (booking.status === "returned" && bookingDay(booking.pickupDate) < today) {
        return [toRow(booking, booking.pickupDate, names, nowStamp, today, true, "Return")];
      }
      return [];
    })
    .sort((a, b) => bookingStamp(a.when).localeCompare(bookingStamp(b.when)));

  const boardReady = role !== null && load === "ready";

  return (
      <div className={styles.layout} data-solo={role !== null && rider ? "true" : "false"}>
        <div className={styles.work}>
          {role !== null && rider ? null : load === "denied" || load === "error" ? null : (
            <RequestedBookings rows={rows} names={names} holding={role === null || load === "loading" || load === "idle"} />
          )}
          <div className={styles.toolbar}>
            <div className={styles.switcher}>
              <button type="button" className={styles.step} aria-label="Previous day" onClick={() => move(-1)}>
                <Icon name="chevron-left" size={16} />
              </button>
              <p className={styles.dayName} aria-live="polite">
                {heading}
              </p>
              <button type="button" className={styles.step} aria-label="Next day" onClick={() => move(1)}>
                <Icon name="chevron-right" size={16} />
              </button>
            </div>
            <div className={styles.picker}>
              <div className={styles.dateField}>
                <span id={dateLabelId}>Date</span>
                <DayPicker labelledBy={dateLabelId} value={day} onChange={setDay} />
              </div>
            </div>
          </div>
          {role === null || load === "loading" || load === "idle" ? (
            <div className={styles.boards} aria-busy="true">
              <BoardHold />
              <BoardHold />
              <BoardHold />
            </div>
          ) : load !== "ready" ? (
            <p className={styles.empty} role="alert">
              {message}
            </p>
          ) : (
            <div className={styles.boards}>
              <DayColumn
                title="Deliveries"
                icon="truck"
                rows={deliveries}
                empty={day === today ? "No deliveries due." : "No deliveries on this day."}
                ready={boardReady}
                nowStamp={nowStamp}
              />
              {rider ? (
                <DayColumn
                  title="Returns"
                  icon="package"
                  rows={pickups}
                  empty={day === today ? "No returns due." : "No returns on this day."}
                  ready={boardReady}
                  nowStamp={nowStamp}
                />
              ) : (
                <DayColumn
                  title="Pickups"
                  icon="package"
                  rows={pickups}
                  empty={day === today ? "No pickups due." : "No pickups on this day."}
                  ready={boardReady}
                  nowStamp={nowStamp}
                />
              )}
              <DayColumn
                title="Incomplete"
                icon="package"
                rows={incomplete}
                empty="No incomplete bookings from earlier days."
                ready={boardReady}
                nowStamp={nowStamp}
              />
            </div>
          )}
        </div>
        {role === null ? <ModuleRail pending /> : !rider ? <ModuleRail /> : null}
      </div>
  );
}

function toRow(
  booking: BookingDoc,
  when: string,
  names: Record<string, string>,
  nowStamp: string,
  today: string,
  overdue = false,
  kind = "",
): BoardRow {
  return {
    booking,
    when,
    name: names[booking.customerId] || booking.customerId,
    overdue,
    kind,
    urgency: urgencyFor(when, nowStamp, today),
  };
}

function BoardHold() {
  return (
    <section className={styles.board} aria-hidden="true">
      <div className={styles.boardHead}>
        <Shimmer className={styles.holdIcon} />
        <div className={styles.boardTitle}>
          <Shimmer className={styles.holdWord} />
          <Shimmer className={styles.holdCount} />
        </div>
      </div>
      <p className={styles.empty}>
        <Shimmer className={styles.holdSentence} />
      </p>
    </section>
  );
}

function DayColumn({
  title,
  icon,
  rows,
  empty,
  ready,
  nowStamp,
}: {
  title: string;
  icon: IconName;
  rows: BoardRow[];
  empty: string;
  ready: boolean;
  nowStamp: string;
}) {
  const titleId = useId();
  return (
    <section className={styles.board} aria-labelledby={titleId} aria-busy={ready ? undefined : "true"}>
      <div className={styles.boardHead}>
        <span className={styles.boardIcon} aria-hidden>
          <Icon name={icon} size={18} />
        </span>
        <h2 id={titleId} className={styles.boardTitle}>
          {title}
          <span className={styles.count}>{rows.length}</span>
        </h2>
      </div>
      {rows.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((row) => {
            const left = minutesUntil(bookingStamp(row.when), nowStamp);
            const label = urgencyLabel(row.urgency, left);
            return (
              <li key={row.booking.id}>
                <button
                  type="button"
                  className={styles.row}
                  onClick={() => openAppPath(bookingsDetailPath(row.booking.id))}
                >
                  <span className={styles.rowCopy}>
                    <span className={styles.rowName}>{row.name}</span>
                    <span className={styles.rowMeta}>
                      {row.kind ? `${row.kind} · ` : ""}
                      {handoverLabel(row.booking.handover)} · {row.booking.id} ·{" "}
                      <span className={styles.rowWhen}>{bookingTableWhen(row.when)}</span>
                      {row.overdue ? " · Earlier" : ""}
                    </span>
                  </span>
                  {label ? (
                    <span className={styles.tag} data-urgency={row.urgency}>
                      {label}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
