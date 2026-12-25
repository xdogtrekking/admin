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
export function statusSteps(type: BookingType, status: BookingStatus, paid = true): BookingStatus[] {
  if (type !== "offline") return [...BOOKING_STATUSES];
  if (status === "cancelled") return paid ? ["pending", "confirmed", "cancelled"] : ["pending", "cancelled"];
  if (status === "refunded") return ["pending", "confirmed", "refunded"];
  if (status === "ready" || status === "failed") return ["pending", status];
  return OFFLINE_PATH;
}

export function BookingStatusIcon({ status, size = 16 }: { status: BookingStatus; size?: number }) {
  return <Icon name={STATUS_ICONS[status]} size={size} />;
}

export function nextOfflineStatus(status: BookingStatus): BookingStatus | null {
  const index = OFFLINE_PATH.indexOf(status);
  if (index < 0 || index >= OFFLINE_PATH.length - 1) return null;
  return OFFLINE_PATH[index + 1] ?? null;
}

export function BookingStatusStepper({
  type,
  status,
  paid = true,
  next = null,
  onNext,
  busy = false,
}: {
  type: BookingType;
  status: BookingStatus;
  paid?: boolean;
  next?: BookingStatus | null;
  onNext?: (status: BookingStatus) => void;
  busy?: boolean;
}) {
  const steps = statusSteps(type, status, paid);
  return (
    <div className={styles.statusTrack}>
      <nav aria-label="Booking status">
        <ol className={styles.breadcrumb}>
          {steps.map((step, index) => {
            const current = step === status;
            const canMove = Boolean(onNext && next && step === next);
            const place = steps.length === 1 ? "only" : index === 0 ? "start" : index === steps.length - 1 ? "end" : "mid";
            return (
              <li
                key={step}
                className={styles.crumb}
                data-status={step}
                data-current={current ? "true" : "false"}
                data-next={canMove ? "true" : "false"}
                data-place={place}
              >
                <span className={styles.crumbShape}>
                  {canMove ? (
                    <button
                      type="button"
                      className={`${styles.crumbLabel} ${styles.crumbButton}`}
                      disabled={busy}
                      onClick={() => onNext?.(step)}
                    >
                      <BookingStatusIcon status={step} />
                      <span>{step}</span>
                    </button>
                  ) : (
                    <span className={styles.crumbLabel} aria-current={current ? "step" : undefined}>
                      <BookingStatusIcon status={step} />
                      <span>{step}</span>
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>
      <button
        type="button"
        className={styles.statusInfo}
        aria-label="Booking statuses"
        onClick={() => openAppPath(bookingsStatusesPath(status, type))}
      >
        i
      </button>
    </div>
  );
}
