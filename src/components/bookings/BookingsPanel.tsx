"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { openAppPath } from "@/lib/appPath";
import { bookingFromData, bookingsCreatePath, bookingsDetailPath, rupees, type BookingDoc } from "@/lib/bookings";
import { getFirebaseFirestore } from "@/lib/firebase";
import { Shimmer } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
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
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "index" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<BookingDoc[]>([]);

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

  return (
    <div className={styles.desk}>
      <p className={styles.intro}>Create an offline booking as pending. Open a row to attach a txn photo, confirm payment, and generate the invoice.</p>
      <div className={styles.toolbar}>
        <p className={catalog.note}>Offline bookings skip the payment gateway.</p>
        <button type="button" className={catalog.primary} onClick={() => openAppPath(bookingsCreatePath("bookings"))}>
          New booking
        </button>
      </div>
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
                <button type="button" className={`${catalog.row} ${styles.rowButton}`} onClick={() => openAppPath(bookingsDetailPath(row.id))}>
                  <span className={catalog.rowName}>{row.id}</span>
                  <span className={catalog.meta}>
                    {row.type} · {row.status}
                  </span>
                  <span className={catalog.meta}>
                    {shortDay(row.deliveryDate)} → {shortDay(row.pickupDate)} · {row.days} days
                  </span>
                  <span className={catalog.meta}>{rupees(row.totalPrices.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
