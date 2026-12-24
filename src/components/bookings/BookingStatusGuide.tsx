"use client";

import { useState } from "react";
import { BOOKING_STATUSES, type BookingStatus } from "@/lib/bookings";
import { BookingStatusIcon } from "./BookingStatus";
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
    outbound: ["Online: ready, after inquiry photos", "Offline: confirmed, after the txn-photo and a human confirm"],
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
    meaning: "Payment is verified and the dates are held. Online: payment-gateway success. Offline: a human confirms after the txn-photo.",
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
    meaning: "Cancelled from confirmed, before delivery. A delivered booking is not cancelled; it comes back through return.",
    inbound: ["confirmed"],
    outbound: ["None"],
  },
  refunded: {
    meaning: "Ops cannot fulfil the booking.",
    inbound: ["confirmed"],
    outbound: ["None"],
  },
};

function FlowNode({
  status,
  selected,
  onSelect,
}: {
  status: BookingStatus;
  selected: BookingStatus;
  onSelect: (status: BookingStatus) => void;
}) {
  return (
    <button
      type="button"
      className={styles.flowNode}
      data-current={status === selected ? "true" : "false"}
      aria-pressed={status === selected}
      onClick={() => onSelect(status)}
    >
      <BookingStatusIcon status={status} />
      <span>{status}</span>
    </button>
  );
}

function FlowLine() {
  return <span className={styles.flowLine} aria-hidden="true" />;
}

/** Display-only status map. Does not change booking transitions. */
export function BookingStatusGuide() {
  const [selected, setSelected] = useState<BookingStatus>("pending");
  const detail = STATUS_GUIDE[selected];

  return (
    <div className={styles.desk}>
      <p className={styles.intro}>Statuses in locked order. Offline bookings skip ready and failed.</p>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Online</h3>
        <div className={styles.flow} aria-label="Online booking status flow">
          <div className={styles.flowRow}>
            <FlowNode status="pending" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="ready" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="confirmed" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="delivered" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="returned" selected={selected} onSelect={setSelected} />
          </div>
          <div className={styles.flowBranch}>
            <span className={styles.flowHint}>ready</span>
            <FlowLine />
            <FlowNode status="failed" selected={selected} onSelect={setSelected} />
          </div>
          <div className={styles.flowBranch}>
            <span className={styles.flowHint}>confirmed</span>
            <FlowLine />
            <FlowNode status="cancelled" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="refunded" selected={selected} onSelect={setSelected} />
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Offline</h3>
        <p className={styles.hitMeta}>Offline bookings skip ready and failed. pending goes to confirmed.</p>
        <div className={styles.flow} aria-label="Offline booking status flow">
          <div className={styles.flowRow}>
            <FlowNode status="pending" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="confirmed" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="delivered" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="returned" selected={selected} onSelect={setSelected} />
          </div>
          <div className={styles.flowBranch}>
            <span className={styles.flowHint}>confirmed</span>
            <FlowLine />
            <FlowNode status="cancelled" selected={selected} onSelect={setSelected} />
            <FlowLine />
            <FlowNode status="refunded" selected={selected} onSelect={setSelected} />
          </div>
        </div>
      </section>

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
