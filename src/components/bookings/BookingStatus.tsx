"use client";

import { useEffect, useRef, useState } from "react";
import { bookingsStatusesPath, type BookingStatus, type BookingType } from "@/lib/bookings";
import { openAppPath } from "@/lib/appPath";
import { Icon } from "@/components/Icon";
import type { DocsIconName } from "@/components/icons";
import styles from "./bookings.module.css";

/** Locked schema order. Display only. */
const STATUS_ICONS: Record<BookingStatus, DocsIconName> = {
  requested: "document",
  pending: "clock",
  confirmed: "check",
  delivered: "truck",
  returned: "return",
  completed: "package",
  cancelled: "ban",
};

const OFFLINE_PATH: BookingStatus[] = ["pending", "confirmed", "delivered", "returned", "completed"];
const ONLINE_PATH: BookingStatus[] = ["requested", "pending", "confirmed", "delivered", "returned", "completed"];

function fulfillmentPath(type: BookingType): BookingStatus[] {
  return type === "online" ? ONLINE_PATH : OFFLINE_PATH;
}

/**
 * Online: requested → pending → confirmed → delivered → returned → completed.
 * Offline: pending → confirmed → delivered → returned → completed.
 * cancelled appears on the breadcrumb when that is the current status.
 */
export function statusSteps(type: BookingType, status: BookingStatus, paid = true): BookingStatus[] {
  if (status === "cancelled") {
    if (type === "online") return paid ? ["requested", "pending", "confirmed", "cancelled"] : ["requested", "pending", "cancelled"];
    return paid ? ["pending", "confirmed", "cancelled"] : ["pending", "cancelled"];
  }
  return fulfillmentPath(type);
}

export function BookingStatusIcon({ status, size = 16 }: { status: BookingStatus; size?: number }) {
  return <Icon name={STATUS_ICONS[status]} size={size} />;
}

export type CrumbPlace = "only" | "start" | "mid" | "end";

function crumbOutlinePath(place: CrumbPlace, width: number, height: number): string {
  const notch = 12;
  const radius = 12;
  const inset = 5;
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - inset;
  const mid = height / 2;
  if (place === "only") {
    return `M ${left + radius} ${top} H ${right - radius} Q ${right} ${top} ${right} ${top + radius} V ${bottom - radius} Q ${right} ${bottom} ${right - radius} ${bottom} H ${left + radius} Q ${left} ${bottom} ${left} ${bottom - radius} V ${top + radius} Q ${left} ${top} ${left + radius} ${top} Z`;
  }
  if (place === "start") {
    return `M ${left + radius} ${top} H ${right - notch} L ${right} ${mid} L ${right - notch} ${bottom} H ${left + radius} Q ${left} ${bottom} ${left} ${bottom - radius} V ${top + radius} Q ${left} ${top} ${left + radius} ${top} Z`;
  }
  if (place === "end") {
    return `M ${left} ${top} H ${right - radius} Q ${right} ${top} ${right} ${top + radius} V ${bottom - radius} Q ${right} ${bottom} ${right - radius} ${bottom} H ${left} L ${left + notch} ${mid} Z`;
  }
  return `M ${left} ${top} H ${right - notch} L ${right} ${mid} L ${right - notch} ${bottom} H ${left} L ${left + notch} ${mid} Z`;
}

export function CrumbOutline({ place }: { place: CrumbPlace }) {
  const ref = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ w: 0, h: 52 });

  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const read = () => setBox({ w: host.clientWidth + 16, h: host.clientHeight + 16 });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  if (box.w < 8) return <svg ref={ref} className={styles.crumbOutline} aria-hidden="true" />;
  return (
    <svg ref={ref} className={styles.crumbOutline} viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
      <path
        d={crumbOutlinePath(place, box.w, box.h)}
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="miter"
        strokeMiterlimit="8"
      />
    </svg>
  );
}

export function nextBookingStatus(type: BookingType, status: BookingStatus): BookingStatus | null {
  if (type === "online" && status === "pending") return null;
  const path = fulfillmentPath(type);
  const index = path.indexOf(status);
  if (index < 0 || index >= path.length - 1) return null;
  return path[index + 1] ?? null;
}

export function nextOfflineStatus(status: BookingStatus): BookingStatus | null {
  return nextBookingStatus("offline", status);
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
                {current ? <CrumbOutline place={place} /> : null}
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
