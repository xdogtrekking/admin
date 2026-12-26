"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import {
  auditFromData,
  rupees,
  shopWhen,
  type AuditEventType,
  type BookingAudit,
  type BookingStatus,
} from "@/lib/bookings";
import { getFirebaseFirestore, storageDownloadUrl } from "@/lib/firebase";
import { CustomerPhoto } from "@/components/customers/CustomerPhoto";
import { Shimmer } from "@/components/Shimmer";
import catalog from "@/components/catalog/shared/catalog.module.css";
import { BookingStatusIcon } from "./BookingStatus";
import styles from "./bookings.module.css";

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
    const forfeitFold =
      audit.eventType === "cancelled" &&
      Boolean(older.internalNotes?.includes("invoice forfeited") || older.customerNotes?.includes("invoice forfeited"));
    if (!photoFold && !forfeitFold) continue;
    const customerNotes =
      audit.customerNotes && older.customerNotes && audit.customerNotes === older.customerNotes
        ? audit.customerNotes
        : [audit.customerNotes, older.customerNotes].filter(Boolean).join(". ");
    const internalNotes =
      audit.internalNotes && older.internalNotes && audit.internalNotes === older.internalNotes
        ? audit.internalNotes
        : [audit.internalNotes, older.internalNotes].filter(Boolean).join(". ");
    folded.set(audit.id, {
      ...audit,
      ...(customerNotes ? { customerNotes } : {}),
      ...(internalNotes ? { internalNotes } : {}),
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
  return <AuditPhoto src={src} />;
}

function AuditPhoto({ src }: { src: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={styles.auditThumb} aria-label="View audit photo" onClick={() => setOpen(true)}>
        <img className={styles.evidenceImg} src={src} alt="" />
      </button>
      {open ? <AuditLightbox src={src} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AuditLightbox({ src, onClose }: { src: string; onClose: () => void }) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function trap(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    event.preventDefault();
    closeRef.current?.focus();
  }

  return (
    <div
      className={catalog.confirmScrim}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.auditLightbox}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={trap}
      >
        <h2 id={titleId} className={styles.auditLightboxTitle}>
          Audit photo
        </h2>
        <img className={styles.auditLightboxImg} src={src} alt="Audit photo" />
        <button ref={closeRef} type="button" className={catalog.ghost} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

export function BookingAudits({ id, reloadKey }: { id: string; reloadKey?: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [audits, setAudits] = useState<BookingAudit[]>([]);
  const [recorders, setRecorders] = useState<Record<string, { name: string; photo: string }>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      setStatus("loading");
      try {
        const auditSnap = await getDocs(collection(getFirebaseFirestore(), "bookings", id, "audits"));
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
  }, [id, reloadKey]);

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

  if (status !== "ready") {
    return (
      <p className={catalog.error} role="alert">
        {message}
      </p>
    );
  }

  return (
    <div className={styles.desk}>
      {audits.length === 0 ? (
        <p className={catalog.note}>No audit events on this booking.</p>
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
            {audits.map((audit) => {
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
                    {shopWhen(audit.at)}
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
                  {audit.customerNotes ? <p className={styles.auditNotes}>Customer notes: {audit.customerNotes}</p> : null}
                  {audit.internalNotes ? <p className={styles.auditNotes}>Internal notes: {audit.internalNotes}</p> : null}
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
