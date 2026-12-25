"use client";

import { useState } from "react";
import { BOOKING_STATUSES, type BookingStatus, type BookingType } from "@/lib/bookings";
import { BookingStatusIcon, CrumbOutline } from "./BookingStatus";
import styles from "./bookings.module.css";

type StatusGuide = {
  meaning: string;
  inbound: string[];
  outbound: string[];
};

const STATUS_GUIDE: Record<BookingStatus, StatusGuide> = {
  pending: {
    meaning: "The booking exists and payment is not confirmed. Online bookings start here on Send Inquiry. Offline bookings start here when staff create them.",
    inbound: ["Start of every booking"],
    outbound: ["Online: ready, after inquiry photos", "Offline: confirmed, after assets and notes and a human confirm", "cancelled, direct from pending"],
  },
  ready: {
    meaning: "Online only. Inquiry photos are done and checkout is unlocked. Offline bookings skip ready.",
    inbound: ["Online: pending"],
    outbound: ["Online: confirmed on payment success", "Online: failed on payment failure"],
  },
  failed: {
    meaning: "Online only. Payment failed. This is a dead-end: a payment retry does not change the status. Offline bookings skip failed.",
    inbound: ["Online: ready"],
    outbound: ["None"],
  },
  confirmed: {
    meaning: "Payment is verified and the dates are held. Online: payment-gateway success. Offline: a human confirms after assets and notes.",
    inbound: ["Online: ready", "Offline: pending"],
    outbound: ["delivered", "cancelled, from confirmed before delivery", "refunded, when ops cannot fulfil"],
  },
  delivered: {
    meaning: "The gear has been handed over.",
    inbound: ["confirmed", "Admin override from returned"],
    outbound: ["returned"],
  },
  returned: {
    meaning: "The gear is back after pickup.",
    inbound: ["delivered"],
    outbound: ["Admin override to delivered"],
  },
  cancelled: {
    meaning: "Cancelled from pending, or from confirmed before delivery. A delivered booking is not cancelled; it comes back through return.",
    inbound: ["pending", "confirmed"],
    outbound: ["None"],
  },
  refunded: {
    meaning: "Ops cannot fulfil the booking.",
    inbound: ["confirmed"],
    outbound: ["None"],
  },
};

function TrailCrumb({
  status,
  selected,
  onSelect,
  place,
}: {
  status: BookingStatus;
  selected: BookingStatus;
  onSelect: (status: BookingStatus) => void;
  place: "only" | "start" | "mid" | "end";
}) {
  return (
    <li
      className={styles.crumb}
      data-status={status}
      data-current={status === selected ? "true" : "false"}
      data-next="true"
      data-place={place}
    >
      {status === selected ? <CrumbOutline place={place} /> : null}
      <span className={styles.crumbShape}>
        <button
          type="button"
          className={`${styles.crumbLabel} ${styles.crumbButton}`}
          aria-pressed={status === selected}
          onClick={() => onSelect(status)}
        >
          <BookingStatusIcon status={status} />
          <span>{status}</span>
        </button>
      </span>
    </li>
  );
}

function StatusTrail({
  label,
  steps,
  selected,
  onSelect,
}: {
  label: string;
  steps: BookingStatus[];
  selected: BookingStatus;
  onSelect: (status: BookingStatus) => void;
}) {
  return (
    <ol className={styles.breadcrumb} aria-label={label}>
      {steps.map((status, index) => (
        <TrailCrumb
          key={status}
          status={status}
          selected={selected}
          onSelect={onSelect}
          place={steps.length === 1 ? "only" : index === 0 ? "start" : index === steps.length - 1 ? "end" : "mid"}
        />
      ))}
    </ol>
  );
}

/** Display-only status map. Does not change booking transitions. */
export function BookingStatusGuide({ status, type }: { status: BookingStatus | ""; type: BookingType | "" }) {
  const [selected, setSelected] = useState<BookingStatus>(status || "pending");
  const detail = STATUS_GUIDE[selected];
  const showOnline = type !== "offline";
  const showOffline = type !== "online";

  return (
    <div className={styles.desk}>
      <p className={styles.intro}>Statuses in locked order. Offline bookings skip ready and failed.</p>

      {showOnline ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Online</h3>
          <StatusTrail
            label="Online booking status trail"
            steps={["pending", "ready", "confirmed", "delivered", "returned"]}
            selected={selected}
            onSelect={setSelected}
          />
          <StatusTrail label="Online payment failure" steps={["ready", "failed"]} selected={selected} onSelect={setSelected} />
          <StatusTrail label="Online cancel from pending" steps={["pending", "cancelled"]} selected={selected} onSelect={setSelected} />
          <StatusTrail
            label="Online cancel and refund"
            steps={["confirmed", "cancelled", "refunded"]}
            selected={selected}
            onSelect={setSelected}
          />
        </section>
      ) : null}

      {showOffline ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Offline</h3>
          <p className={styles.hitMeta}>Offline bookings skip ready and failed. pending goes to confirmed.</p>
          <StatusTrail
            label="Offline booking status trail"
            steps={["pending", "confirmed", "delivered", "returned"]}
            selected={selected}
            onSelect={setSelected}
          />
          <StatusTrail label="Offline cancel from pending" steps={["pending", "cancelled"]} selected={selected} onSelect={setSelected} />
          <StatusTrail
            label="Offline cancel and refund"
            steps={["confirmed", "cancelled", "refunded"]}
            selected={selected}
            onSelect={setSelected}
          />
        </section>
      ) : null}

      <section className={styles.section} aria-live="polite">
        <h3 className={styles.sectionTitle}>
          <span className={styles.statusMark}>
            <BookingStatusIcon status={selected} size={18} />
            {selected}
          </span>
        </h3>
        <p className={styles.hitMeta}>{detail.meaning}</p>
        <p className={styles.hitMeta}>In: {detail.inbound.join("; ")}</p>
        <p className={styles.hitMeta}>Out: {detail.outbound.join("; ")}</p>
        <p className={styles.sr}>{BOOKING_STATUSES.join(", ")}</p>
      </section>
    </div>
  );
}
