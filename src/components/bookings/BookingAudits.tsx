"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { auditFromData, bookingFromData, rupees, type BookingAudit, type BookingDoc } from "@/lib/bookings";
import { getFirebaseFirestore, storageDownloadUrl } from "@/lib/firebase";
import { Shimmer } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import styles from "./bookings.module.css";

function AuditAsset({ stored }: { stored: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true;
    void storageDownloadUrl(stored)
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => {
        if (alive) setSrc("");
      });
    return () => {
      alive = false;
    };
  }, [stored]);
  if (!src) return <Shimmer width="40%" />;
  return <img className={styles.evidenceImg} src={src} alt="" />;
}

export function BookingAudits({ id }: { id: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "denied" | "error">("loading");
  const [booking, setBooking] = useState<BookingDoc | null>(null);
  const [audits, setAudits] = useState<BookingAudit[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      setStatus("loading");
      try {
        const snap = await getDoc(doc(getFirebaseFirestore(), "bookings", id));
        if (!alive) return;
        if (!snap.exists()) {
          setBooking(null);
          setAudits([]);
          setStatus("missing");
          setMessage("This booking is not in Firestore.");
          return;
        }
        const next = bookingFromData(snap.id, snap.data() as Record<string, unknown>);
        if (!next) {
          setBooking(null);
          setAudits([]);
          setStatus("error");
          setMessage("This booking record is not valid.");
          return;
        }
        const auditSnap = await getDocs(collection(getFirebaseFirestore(), "bookings", next.id, "audits"));
        if (!alive) return;
        setBooking(next);
        setAudits(
          auditSnap.docs
            .flatMap((row) => {
              const audit = auditFromData(row.id, row.data() as Record<string, unknown>);
              return audit ? [audit] : [];
            })
            .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)),
        );
        setMessage("");
        setStatus("ready");
      } catch (error) {
        if (!alive) return;
        const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
        setStatus(code.includes("permission-denied") ? "denied" : "error");
        setMessage(code.includes("permission-denied") ? "This phone cannot read this booking." : "Could not load these audits.");
      }
    }
    void load();
    return () => {
      alive = false;
    };
  }, [id]);

  if (status === "loading") {
    return (
      <div className={styles.desk} aria-busy="true">
        <Shimmer width="40%" />
        <Shimmer width="68%" />
        <Shimmer width="54%" />
      </div>
    );
  }

  if (status !== "ready" || !booking) {
    return (
      <p className={catalog.error} role="alert">
        {message}
      </p>
    );
  }

  return (
    <div className={styles.desk}>
      <p className={styles.hitMeta}>
        {booking.type} · {booking.status} · {booking.id}
      </p>
      {audits.length === 0 ? (
        <p className={catalog.note}>No audit events on this booking.</p>
      ) : (
        <ol className={styles.timeline}>
          {audits.map((audit) => (
            <li key={audit.id} className={styles.timelineItem}>
              <p className={styles.hitName}>{audit.eventType}</p>
              <p className={styles.hitMeta}>{audit.at}</p>
              {audit.refundType ? (
                <p className={styles.hitMeta}>
                  refund {audit.refundType}
                  {audit.refundAmount != null ? ` · ${rupees(audit.refundAmount)}` : ""}
                </p>
              ) : null}
              {audit.notes ? <p className={styles.auditNotes}>{audit.notes}</p> : null}
              {audit.assets?.map((asset) => (
                <AuditAsset key={asset.url} stored={asset.url} />
              ))}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
