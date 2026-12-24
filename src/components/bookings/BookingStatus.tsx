"use client";

import { BOOKING_STATUSES, bookingsStatusesPath, type BookingStatus, type BookingType } from "@/lib/bookings";
import { openAppPath } from "@/lib/appPath";
import { Icon } from "@/components/Icon";
import type { DocsIconName } from "@/components/icons";
import styles from "./bookings.module.css";

/** Locked schema order. Display only. */
const STATUS_ICONS: Record<BookingStatus, DocsIconName> = {
  pending: "clock",
  ready: "document",
  failed: "alert",
  confirmed: "check",
  delivered: "truck",
  returned: "return",
  cancelled: "ban",
  refunded: "receipt",
};

const OFFLINE_PATH: BookingStatus[] = ["pending", "confirmed", "delivered", "returned"];

/**
 * Offline stays on pending → confirmed → delivered → returned.
 * cancelled and refunded appear only when that is the current status.
 * ready and failed stay off that path.
 */
export function statusSteps(type: BookingType, status: BookingStatus): BookingStatus[] {
  if (type !== "offline") return [...BOOKING_STATUSES];
  if (status === "cancelled") return ["pending", "confirmed", "cancelled"];
  if (status === "refunded") return ["pending", "confirmed", "refunded"];
  if (status === "ready" || status === "failed") return ["pending", status];
  return OFFLINE_PATH;
}

export function BookingStatusIcon({ status, size = 16 }: { status: BookingStatus; size?: number }) {
  return <Icon name={STATUS_ICONS[status]} size={size} />;
}

export function BookingStatusStepper({ type, status }: { type: BookingType; status: BookingStatus }) {
  const steps = statusSteps(type, status);
  const current = steps.indexOf(status);
  return (
    <div className={styles.statusTrack}>
      <ol className={styles.stepper} aria-label="Booking status">
        {steps.map((step, index) => (
          <li
            key={step}
            className={styles.step}
            data-current={step === status ? "true" : "false"}
            data-place={index === 0 ? "start" : index === steps.length - 1 ? "end" : "mid"}
            aria-current={step === status ? "step" : undefined}
          >
            <BookingStatusIcon status={step} />
            <span>{step}</span>
            {current >= 0 && index < current ? <span className={styles.sr}>done</span> : null}
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.statusInfo}
        aria-label="Booking statuses"
        onClick={() => openAppPath(bookingsStatusesPath())}
      >
        i
      </button>
    </div>
  );
}
