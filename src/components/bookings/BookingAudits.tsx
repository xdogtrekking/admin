"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import {
  AUDIT_EVENT_TYPES,
  REFUND_CHOICES,
  auditFromData,
  bookingFromData,
  rupees,
  type AuditEventType,
  type BookingAudit,
  type BookingDoc,
  type BookingStatus,
  type RefundChoice,
} from "@/lib/bookings";
import { getFirebaseFirestore, storageDownloadUrl } from "@/lib/firebase";
import { CustomerPhoto } from "@/components/customers/CustomerPhoto";
import { OptionMenu } from "@/components/OptionMenu";
import { Shimmer } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusIcon } from "./BookingStatus";
import styles from "./bookings.module.css";

const EVENT_FILTERS = ["all", ...AUDIT_EVENT_TYPES] as const;
const REFUND_FILTERS = ["all", "any", ...REFUND_CHOICES] as const;

function auditWhen(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    const date = iso.slice(0, 10);
    const time = iso.slice(11, 16);
    return time ? `${date} ${time}` : date;
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(parsed);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")} ${value("hour")}:${value("minute")} IST`;
}

function isBookingStatus(value: AuditEventType): value is BookingStatus {
  return value !== "others";
}

/** Older writes put confirm photos or invoice-forfeit notes on a following others row. */
function attachStatusAssets(audits: BookingAudit[]): BookingAudit[] {
  const skip = new Set<string>();
  const folded = new Map<string, BookingAudit>();
  for (let index = 0; index < audits.length; index += 1) {
    const audit = audits[index];
    if (!audit || audit.eventType === "others") continue;
    const older = audits[index + 1];
    if (!older || older.eventType !== "others" || older.customerId !== audit.customerId) continue;
    const photoFold = !(audit.assets && audit.assets.length > 0) && Boolean(older.assets && older.assets.length > 0);
    const forfeitFold = audit.eventType === "cancelled" && Boolean(older.notes?.includes("invoice forfeited"));
    if (!photoFold && !forfeitFold) continue;
    const notes =
      audit.notes && older.notes && audit.notes === older.notes
        ? audit.notes
        : [audit.notes, older.notes].filter(Boolean).join(". ");
    folded.set(audit.id, {
      ...audit,
      ...(notes ? { notes } : {}),
      ...(photoFold && older.assets ? { assets: older.assets } : {}),
    });
    skip.add(older.id);
  }
  return audits.flatMap((audit) => {
    if (skip.has(audit.id)) return [];
    return [folded.get(audit.id) ?? audit];
  });
}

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
  const [recorders, setRecorders] = useState<Record<string, { name: string; photo: string }>>({});
  const [message, setMessage] = useState("");
  const [eventFilter, setEventFilter] = useState<(typeof EVENT_FILTERS)[number]>("all");
  const [refundFilter, setRefundFilter] = useState<(typeof REFUND_FILTERS)[number]>("all");
  const eventFilterId = useId();
  const refundFilterId = useId();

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
        const nextAudits = auditSnap.docs
          .flatMap((row) => {
            const audit = auditFromData(row.id, row.data() as Record<string, unknown>);
            return audit ? [audit] : [];
          })
          .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
        const people: Record<string, { name: string; photo: string }> = {};
        await Promise.all(
          [...new Set(nextAudits.map((audit) => audit.customerId))].map(async (customerId) => {
            try {
              const customer = await getDoc(doc(getFirebaseFirestore(), "customers", customerId));
              const data = customer.exists() ? customer.data() : {};
              const billingName = data.billingName;
              const photo = data.photo;
              people[customerId] = {
                name: typeof billingName === "string" && billingName.trim() ? billingName.trim() : "Unnamed customer",
                photo: typeof photo === "string" ? photo : "",
              };
            } catch {
              people[customerId] = { name: "Unnamed customer", photo: "" };
            }
          }),
        );
        if (!alive) return;
        setBooking(next);
        setAudits(attachStatusAssets(nextAudits));
        setRecorders(people);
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

  const visible = useMemo(() => {
    return audits.filter((audit) => {
      if (eventFilter !== "all" && audit.eventType !== eventFilter) return false;
      if (refundFilter === "all") return true;
      if (refundFilter === "any") return Boolean(audit.refundType && audit.refundType !== "none");
      if (refundFilter === "none") return !audit.refundType || audit.refundType === "none";
      return audit.refundType === refundFilter;
    });
  }, [audits, eventFilter, refundFilter]);

  if (status === "loading") {
    return (
      <div className={styles.desk} aria-busy="true">
        <Shimmer width="40%" />
        <div className={styles.listTable}>
          <div className={`${styles.listHead} ${styles.auditHead}`}>
            <span>Reported by</span>
            <span>Event</span>
            <span>When</span>
            <span>Refund</span>
            <span>Amount</span>
          </div>
          <ul className={styles.listRows}>
            {Array.from({ length: 4 }, (_, index) => (
              <li key={index}>
                <div className={`${styles.listRow} ${styles.auditRow}`}>
                  <Shimmer width="70%" />
                  <Shimmer width="80%" />
                  <Shimmer width="60%" />
                  <Shimmer width="50%" />
                  <Shimmer width="40%" />
                </div>
              </li>
            ))}
          </ul>
        </div>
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
      <div className={styles.auditFilters}>
        <div className={catalog.filter}>
          <span id={eventFilterId}>Event</span>
          <OptionMenu
            labelledBy={eventFilterId}
            value={eventFilter}
            options={EVENT_FILTERS}
            onChange={(value) => setEventFilter(value as (typeof EVENT_FILTERS)[number])}
          />
        </div>
        <div className={catalog.filter}>
          <span id={refundFilterId}>Refund</span>
          <OptionMenu
            labelledBy={refundFilterId}
            value={refundFilter}
            options={REFUND_FILTERS}
            onChange={(value) => setRefundFilter(value as RefundChoice | "all" | "any")}
          />
        </div>
      </div>
      {audits.length === 0 ? (
        <p className={catalog.note}>No audit events on this booking.</p>
      ) : visible.length === 0 ? (
        <p className={catalog.note}>No audit events match these filters.</p>
      ) : (
        <div className={styles.listTable}>
          <div className={`${styles.listHead} ${styles.auditHead}`}>
            <span>Reported by</span>
            <span>Event</span>
            <span>When</span>
            <span>Refund</span>
            <span>Amount</span>
          </div>
          <ul className={styles.listRows}>
            {visible.map((audit) => {
              const person = recorders[audit.customerId] ?? { name: "Unnamed customer", photo: "" };
              return (
              <li key={audit.id}>
                <div className={`${styles.listRow} ${styles.auditRow}`}>
                  <span className={styles.identity}>
                    <CustomerPhoto stored={person.photo} />
                    <span>
                      <span className={styles.cellLabel}>Reported by</span>
                      <span className={styles.hitName}>{person.name}</span>
                    </span>
                  </span>
                  <span className={styles.statusMark} data-status={audit.eventType}>
                    {isBookingStatus(audit.eventType) ? <BookingStatusIcon status={audit.eventType} /> : null}
                    <span className={styles.cellLabel}>Event</span>
                    <span className={styles.listId}>{audit.eventType}</span>
                  </span>
                  <span>
                    <span className={styles.cellLabel}>When</span>
                    {auditWhen(audit.at)}
                  </span>
                  {audit.refundType ? (
                    <span>
                      <span className={styles.cellLabel}>Refund</span>
                      {audit.refundType}
                    </span>
                  ) : (
                    <span className={styles.auditEmpty} />
                  )}
                  {audit.refundAmount != null ? (
                    <span>
                      <span className={styles.cellLabel}>Amount</span>
                      {rupees(audit.refundAmount)}
                    </span>
                  ) : (
                    <span className={styles.auditEmpty} />
                  )}
                  {audit.notes ? <p className={styles.auditNotes}>{audit.notes}</p> : null}
                  {audit.assets && audit.assets.length > 0 ? (
                    <div className={styles.auditAssets}>
                      {audit.assets.map((asset) => (
                        <AuditAsset key={asset.url} stored={asset.url} />
                      ))}
                    </div>
                  ) : null}
                </div>
              </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
