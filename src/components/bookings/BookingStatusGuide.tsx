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
  requested: {
    meaning: "Online only. Send Inquiry creates the booking here. Ops checks stock and photos, then sets pending.",
    inbound: ["Online Send Inquiry"],
    outbound: ["pending, after ops stock and photos", "cancelled, from requested"],
  },
  pending: {
    meaning: "Offline create starts here. Online bookings reach pending after ops. Payment is not confirmed.",
    inbound: ["Offline create", "Online: requested"],
    outbound: ["confirmed, after payment or a human confirm", "cancelled, from pending"],
  },
  confirmed: {
    meaning: "Payment is verified and the dates are held. Online: payment-gateway success. Offline: a human confirms.",
    inbound: ["pending"],
    outbound: ["delivered", "cancelled, from confirmed; offline refund optional, online refund partial, full, or zero"],
  },
  delivered: {
    meaning: "The gear has been handed over.",
    inbound: ["confirmed"],
    outbound: ["returned"],
  },
  returned: {
    meaning: "The gear is back. Deposit refund waits for completed.",
    inbound: ["delivered"],
    outbound: ["completed"],
  },
  completed: {
    meaning: "Terminal. Partial or full deposit refund is written here.",
    inbound: ["returned"],
    outbound: ["None"],
  },
  cancelled: {
    meaning: "Terminal. Cancelled from requested, pending, or confirmed.",
    inbound: ["requested", "pending", "confirmed"],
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
  const [selected, setSelected] = useState<BookingStatus>(status || (type === "online" ? "requested" : "pending"));
  const detail = STATUS_GUIDE[selected];
  const showOnline = type !== "offline";
  const showOffline = type !== "online";

  return (
    <div className={styles.desk}>
      <p className={styles.intro}>Fulfillment ends at completed. Cancel from requested, pending, or confirmed.</p>

      {showOnline ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Online</h3>
          <StatusTrail
            label="Online booking status trail"
            steps={["requested", "pending", "confirmed", "delivered", "returned", "completed"]}
            selected={selected}
            onSelect={setSelected}
          />
          <StatusTrail label="Online cancel from requested" steps={["requested", "cancelled"]} selected={selected} onSelect={setSelected} />
          <StatusTrail
            label="Online cancel from pending"
            steps={["requested", "pending", "cancelled"]}
            selected={selected}
            onSelect={setSelected}
          />
          <StatusTrail
            label="Online cancel from confirmed"
            steps={["requested", "pending", "confirmed", "cancelled"]}
            selected={selected}
            onSelect={setSelected}
          />
        </section>
      ) : null}

      {showOffline ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Offline</h3>
          <StatusTrail
            label="Offline booking status trail"
            steps={["pending", "confirmed", "delivered", "returned", "completed"]}
            selected={selected}
            onSelect={setSelected}
          />
          <StatusTrail label="Offline cancel from pending" steps={["pending", "cancelled"]} selected={selected} onSelect={setSelected} />
          <StatusTrail
            label="Offline cancel from confirmed"
            steps={["pending", "confirmed", "cancelled"]}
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
