"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";
import { openAppPath } from "@/lib/appPath";
import {
  BOOKING_STATUSES,
  BOOKING_TYPES,
  bookingFromData,
  bookingTableWhen,
  bookingsCreatePath,
  bookingsDetailPath,
  handoverEndName,
  handoverLabel,
  bookingDays,
  bookingPickupDate,
  handoverStartName,
  isBuyBooking,
  markOfflineDelivered,
  rupees,
  type BookingDoc,
  type BookingStatus,
  type BookingType,
} from "@/lib/bookings";
import { getFirebaseFirestore } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";
import { useStaffGate } from "@/components/StaffShell";
import { DayPicker } from "@/components/DayPicker";
import { OptionMenu } from "@/components/OptionMenu";
import { Shimmer } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusIcon } from "./BookingStatus";
import styles from "./bookings.module.css";

const STATUS_FILTERS = ["all", ...BOOKING_STATUSES] as const;
const TYPE_FILTERS = ["all", ...BOOKING_TYPES] as const;

function readError(error: unknown): "denied" | "index" | "error" {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code.includes("permission-denied")) return "denied";
  if (code.includes("failed-precondition")) return "index";
  return "error";
}


export function BookingsPanel() {
  const { user } = useAuth();
  const gate = useStaffGate();
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "index" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<BookingDoc[]>([]);
  const [customerNames, setCustomerNames] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<string[]>([]);
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [personAlt, setPersonAlt] = useState("");
  const [batchBusy, setBatchBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [typeFilter, setTypeFilter] = useState<(typeof TYPE_FILTERS)[number]>("all");
  const [deliveryFilter, setDeliveryFilter] = useState<string | null>(null);
  const [pickupFilter, setPickupFilter] = useState<string | null>(null);
  const statusFilterId = useId();
  const typeFilterId = useId();
  const deliveryFilterId = useId();
  const pickupFilterId = useId();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatus("loading");
      try {
        const snap = await getDocs(query(collection(getFirebaseFirestore(), "bookings"), orderBy("createdAt", "desc")));
        if (cancelled) return;
        const next = snap.docs.flatMap((row) => {
          const booking = bookingFromData(row.id, row.data() as Record<string, unknown>);
          return booking ? [booking] : [];
        });
        setRows(next);
        const names: Record<string, string> = {};
        await Promise.all(
          [...new Set(next.map((row) => row.customerId))].map(async (customerId) => {
            try {
              const customer = await getDoc(doc(getFirebaseFirestore(), "customers", customerId));
              const billingName = customer.exists() ? customer.data().billingName : "";
              names[customerId] = typeof billingName === "string" && billingName ? billingName : customerId;
            } catch {
              names[customerId] = customerId;
            }
          }),
        );
        if (cancelled) return;
        setCustomerNames(names);
        setMessage(next.length === 0 ? "No bookings yet." : "");
        setStatus("ready");
      } catch (error) {
        if (cancelled) return;
        const kind = readError(error);
        setStatus(kind);
        setMessage(
          kind === "denied"
            ? "This phone cannot read bookings."
            : kind === "index"
              ? "The bookings list is not ready yet."
              : "Could not load bookings.",
        );
      }
    }
    if (gate !== "ready") return;
    void load();
    return () => {
      cancelled = true;
    };
  }, [gate]);

  async function markPickedDelivered() {
    if (!user || picked.length === 0) return;
    setBatchBusy(true);
    setMessage("");
    try {
      const token = await user.getIdTokenResult();
      const recordedBy = typeof token.claims.customerId === "string" ? token.claims.customerId : "";
      if (!recordedBy) throw new Error("This phone cannot update a booking.");
      for (const id of picked) {
        const booking = rows.find((row) => row.id === id);
        if (!booking) continue;
        await markOfflineDelivered({
          booking,
          recordedBy,
          person: { name: personName, phone: personPhone, alternate: personAlt },
          assetTags: "",
        });
      }
      setPicked([]);
      const snap = await getDocs(query(collection(getFirebaseFirestore(), "bookings"), orderBy("createdAt", "desc")));
      const next = snap.docs.flatMap((row) => {
        const booking = bookingFromData(row.id, row.data() as Record<string, unknown>);
        return booking ? [booking] : [];
      });
      setRows(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not mark those bookings delivered.");
      setStatus("ready");
    } finally {
      setBatchBusy(false);
    }
  }

  const visible = useMemo(() => {
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (typeFilter !== "all" && row.type !== typeFilter) return false;
      if (deliveryFilter && row.deliveryDate.slice(0, 10) !== deliveryFilter) return false;
      if (pickupFilter && bookingPickupDate(row).slice(0, 10) !== pickupFilter) return false;
      return true;
    });
  }, [rows, statusFilter, typeFilter, deliveryFilter, pickupFilter]);
  const buyRows = visible.filter((row) => isBuyBooking(row));
  const rentRows = visible.filter((row) => !isBuyBooking(row));
  const confirmedOffline = visible.filter((row) => row.type === "offline" && row.status === "confirmed");
  const filtersOn = statusFilter !== "all" || typeFilter !== "all" || Boolean(deliveryFilter) || Boolean(pickupFilter);

  return (
    <div className={styles.desk}>
      <div className={styles.toolbar}>
        <p className={catalog.note}>Offline bookings skip the payment gateway.</p>
        <button type="button" className={catalog.primary} onClick={() => openAppPath(bookingsCreatePath("bookings"))}>
          New booking
        </button>
      </div>
      {status === "ready" && rows.length > 0 ? (
        <div className={styles.auditFilters}>
          <div className={catalog.filter}>
            <span id={statusFilterId}>Status</span>
            <OptionMenu
              labelledBy={statusFilterId}
              value={statusFilter}
              options={STATUS_FILTERS}
              onChange={(value) => setStatusFilter(value as BookingStatus | "all")}
            />
          </div>
          <div className={catalog.filter}>
            <span id={typeFilterId}>Type</span>
            <OptionMenu
              labelledBy={typeFilterId}
              value={typeFilter}
              options={TYPE_FILTERS}
              onChange={(value) => setTypeFilter(value as BookingType | "all")}
            />
          </div>
          <div className={catalog.filter}>
            <span id={deliveryFilterId}>Delivery</span>
            <DayPicker labelledBy={deliveryFilterId} value={deliveryFilter} onChange={setDeliveryFilter} />
          </div>
          <div className={catalog.filter}>
            <span id={pickupFilterId}>Pickup</span>
            <DayPicker labelledBy={pickupFilterId} value={pickupFilter} onChange={setPickupFilter} />
          </div>
          {filtersOn ? (
            <button
              type="button"
              className={catalog.ghost}
              onClick={() => {
                setStatusFilter("all");
                setTypeFilter("all");
                setDeliveryFilter(null);
                setPickupFilter(null);
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : null}
      {status === "ready" && confirmedOffline.length > 0 ? (
        <div className={styles.batchBar}>
          <p className={catalog.note}>After the run, mark delivered bookings together. Link one delivery person for this batch.</p>
          <div className={styles.batchRow}>
            <input className={catalog.input} placeholder="Delivery person" value={personName} onChange={(event) => setPersonName(event.target.value)} />
            <input className={catalog.input} placeholder="Phone" value={personPhone} onChange={(event) => setPersonPhone(event.target.value)} />
            <input className={catalog.input} placeholder="Alternate phone" value={personAlt} onChange={(event) => setPersonAlt(event.target.value)} />
            <button type="button" className={catalog.primary} disabled={batchBusy || picked.length === 0} onClick={() => void markPickedDelivered()}>
              {batchBusy ? "Saving…" : "Mark delivered"}
            </button>
          </div>
        </div>
      ) : null}
      {status === "loading" ? (
        <>
          <BookingsHold title="Buy" />
          <BookingsHold title="Rent" />
        </>
      ) : null}
      {status !== "loading" && message ? (
        <p className={status === "ready" ? catalog.note : catalog.error} role={status === "ready" ? "status" : "alert"}>
          {message}
        </p>
      ) : null}
      {status === "ready" && rows.length > 0 && visible.length === 0 ? (
        <p className={catalog.note}>No bookings match these filters.</p>
      ) : null}
      {status === "ready" && visible.length > 0 ? (
        <>
          <BookingsTable
            title="Buy"
            empty="No buy bookings."
            rows={buyRows}
            customerNames={customerNames}
            picked={picked}
            setPicked={setPicked}
          />
          <BookingsTable
            title="Rent"
            empty="No rent bookings."
            rows={rentRows}
            customerNames={customerNames}
            picked={picked}
            setPicked={setPicked}
          />
        </>
      ) : null}
    </div>
  );
}

function BookingsHold({ title }: { title: string }) {
  return (
    <section className={styles.listGroup} aria-busy="true">
      <h3 className={styles.sectionTitle}>{title}</h3>
      <div className={styles.listTable}>
        <div className={styles.listHead}>
          <span>ID</span>
          <span>Customer</span>
          <span>Handover</span>
          <span>Status</span>
          <span>Delivery</span>
          <span>Pickup</span>
          <span>Days</span>
          <span>Total</span>
        </div>
        <ul className={styles.listRows}>
          {Array.from({ length: 3 }, (_, index) => (
            <li key={index}>
              <div className={styles.listRow}>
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
    </section>
  );
}

function BookingsTable({
  title,
  empty,
  rows,
  customerNames,
  picked,
  setPicked,
}: {
  title: string;
  empty: string;
  rows: BookingDoc[];
  customerNames: Record<string, string>;
  picked: string[];
  setPicked: (update: (current: string[]) => string[]) => void;
}) {
  const selectable = rows.some((row) => row.type === "offline" && row.status === "confirmed");
  return (
    <section className={styles.listGroup}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {rows.length === 0 ? (
        <p className={catalog.note}>{empty}</p>
      ) : (
        <div className={styles.listTable}>
          <div className={`${styles.listHead}${selectable ? ` ${styles.listHeadPick}` : ""}`}>
            {selectable ? <span>Select</span> : null}
            <span>ID</span>
            <span>Customer</span>
            <span>Handover</span>
            <span>Status</span>
            <span>Delivery</span>
            <span>Pickup</span>
            <span>Days</span>
            <span>Total</span>
          </div>
          <ul className={styles.listRows}>
            {rows.map((row) => (
              <li key={row.id}>
                <div className={`${styles.listRow}${selectable ? ` ${styles.listRowPick}` : ""}`}>
                  {selectable ? (
                    row.type === "offline" && row.status === "confirmed" ? (
                      <label className={styles.batchRow}>
                        <input
                          type="checkbox"
                          checked={picked.includes(row.id)}
                          onChange={(event) =>
                            setPicked((current) =>
                              event.target.checked ? [...current, row.id] : current.filter((id) => id !== row.id),
                            )
                          }
                        />
                        <span className={styles.sr}>Select {row.id}</span>
                      </label>
                    ) : (
                      <span />
                    )
                  ) : null}
                  <button type="button" className={styles.listOpen} onClick={() => openAppPath(bookingsDetailPath(row.id))}>
                    <span className={styles.listId}>
                      <span className={styles.cellLabel}>ID</span>
                      {row.id}
                    </span>
                    <span className={styles.listClip}>
                      <span className={styles.cellLabel}>Customer</span>
                      {customerNames[row.customerId] || row.customerId}
                    </span>
                    <span>
                      <span className={styles.cellLabel}>Handover</span>
                      {handoverLabel(row.handover)} · {row.offer}
                    </span>
                    <span className={styles.statusMark} data-status={row.status}>
                      <BookingStatusIcon status={row.status} />
                      <span className={styles.cellLabel}>Status</span>
                      <span>{row.status}</span>
                    </span>
                    <span className={styles.listWhen}>
                      <span className={styles.cellLabel}>{handoverStartName(row.handover)}</span>
                      {bookingTableWhen(row.deliveryDate)}
                    </span>
                    <span className={styles.listWhen}>
                      <span className={styles.cellLabel}>{handoverEndName(row.handover)}</span>
                      {isBuyBooking(row) ? "—" : bookingTableWhen(bookingPickupDate(row))}
                    </span>
                    <span>
                      <span className={styles.cellLabel}>Days</span>
                      {bookingDays(row) ?? "—"}
                    </span>
                    <span>
                      <span className={styles.cellLabel}>Total</span>
                      {rupees(row.totalPrices.amount)}
                    </span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
