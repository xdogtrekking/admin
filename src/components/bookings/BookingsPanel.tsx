"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { openAppPath } from "@/lib/appPath";
import { bookingFromData, bookingsCreatePath, bookingsDetailPath, markOfflineDelivered, rupees, type BookingDoc } from "@/lib/bookings";
import { getFirebaseFirestore } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";
import { Shimmer } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusIcon } from "./BookingStatus";
import styles from "./bookings.module.css";

function readError(error: unknown): "denied" | "index" | "error" {
  const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code.includes("permission-denied")) return "denied";
  if (code.includes("failed-precondition")) return "index";
  return "error";
}

function shortDay(iso: string): string {
  if (!iso) return "—";
  const date = iso.slice(0, 10);
  return date;
}

export function BookingsPanel() {
  const { user } = useAuth();
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "index" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<BookingDoc[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [personAlt, setPersonAlt] = useState("");
  const [batchBusy, setBatchBusy] = useState(false);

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
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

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
      setRows(
        snap.docs.flatMap((row) => {
          const booking = bookingFromData(row.id, row.data() as Record<string, unknown>);
          return booking ? [booking] : [];
        }),
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not mark those bookings delivered.");
      setStatus("ready");
    } finally {
      setBatchBusy(false);
    }
  }

  const confirmedOffline = rows.filter((row) => row.type === "offline" && row.status === "confirmed");

  return (
    <div className={styles.desk}>
      <div className={styles.toolbar}>
        <p className={catalog.note}>Offline bookings skip the payment gateway.</p>
        <button type="button" className={catalog.primary} onClick={() => openAppPath(bookingsCreatePath("bookings"))}>
          New booking
        </button>
      </div>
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
        <div className={catalog.table} aria-busy="true">
          <div className={catalog.row}>
            <Shimmer width="40%" />
            <Shimmer width="28%" />
          </div>
        </div>
      ) : null}
      {status !== "loading" && message ? (
        <p className={status === "ready" ? catalog.note : catalog.error} role={status === "ready" ? "status" : "alert"}>
          {message}
        </p>
      ) : null}
      {status === "ready" && rows.length > 0 ? (
        <div className={catalog.table}>
          <ul className={catalog.rows}>
            {rows.map((row) => (
              <li key={row.id}>
                <div className={`${catalog.row} ${styles.rowButton}`}>
                  {row.type === "offline" && row.status === "confirmed" ? (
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
                  ) : null}
                  <button type="button" className={styles.rowOpen} onClick={() => openAppPath(bookingsDetailPath(row.id))}>
                    <span className={catalog.rowName}>{row.id}</span>
                    <span className={catalog.meta}>{row.type}</span>
                    <span className={`${catalog.meta} ${styles.statusMark}`} data-status={row.status}>
                      <BookingStatusIcon status={row.status} />
                      <span>{row.status}</span>
                    </span>
                    <span className={catalog.meta}>
                      {shortDay(row.deliveryDate)} → {shortDay(row.pickupDate)} · {row.days} days
                    </span>
                    <span className={catalog.meta}>{rupees(row.totalPrices.amount)}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
