"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { bookingsStatusesPath, type BookingOffer, type BookingStatus, type BookingType } from "@/lib/bookings";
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

const OFFLINE_RENT: BookingStatus[] = ["pending", "confirmed", "delivered", "returned", "completed"];
const ONLINE_RENT: BookingStatus[] = ["requested", "pending", "confirmed", "delivered", "returned", "completed"];
const OFFLINE_BUY: BookingStatus[] = ["pending", "confirmed", "delivered", "completed"];
const ONLINE_BUY: BookingStatus[] = ["requested", "pending", "confirmed", "delivered", "completed"];

function fulfillmentPath(type: BookingType, offer: BookingOffer = "rent"): BookingStatus[] {
  if (offer === "buy") return type === "online" ? ONLINE_BUY : OFFLINE_BUY;
  return type === "online" ? ONLINE_RENT : OFFLINE_RENT;
}

/**
 * Rent online: requested → pending → confirmed → delivered → returned → completed.
 * Rent offline: pending → confirmed → delivered → returned → completed.
 * Buy online: requested → pending → confirmed → delivered → completed.
 * Buy offline: pending → confirmed → delivered → completed.
 * cancelled appears on the breadcrumb when that is the current status.
 * Online requested → cancelled is direct. Do not insert pending unless that booking reached pending.
 */
export function statusSteps(
  type: BookingType,
  status: BookingStatus,
  paid = true,
  offer: BookingOffer = "rent",
  seen: readonly BookingStatus[] = [],
): BookingStatus[] {
  if (status === "cancelled") {
    const confirmed = paid || seen.includes("confirmed");
    const pending = confirmed || seen.includes("pending");
    if (type === "online") {
      if (confirmed) return ["requested", "pending", "confirmed", "cancelled"];
      if (pending) return ["requested", "pending", "cancelled"];
      return ["requested", "cancelled"];
    }
    if (confirmed) return ["pending", "confirmed", "cancelled"];
    return ["pending", "cancelled"];
  }
  return fulfillmentPath(type, offer);
}

export function BookingStatusIcon({ status, size = 16 }: { status: BookingStatus; size?: number }) {
  return <Icon name={STATUS_ICONS[status]} size={size} />;
}

export type CrumbPlace = "only" | "start" | "mid" | "end";

/** Traces the crumb clip shape exactly (notch = 12px, corners = label border radius). */
function crumbOutlinePath(place: CrumbPlace, width: number, height: number, radius: number): string {
  const notch = 12;
  const s = 0.75;
  const l = s;
  const t = s;
  const r = width - s;
  const b = height - s;
  const mid = height / 2;
  const rad = Math.max(0, Math.min(radius - s, (b - t) / 2));
  const arc = (x: number, y: number) => `A ${rad} ${rad} 0 0 1 ${x} ${y}`;
  const leftRound = `H ${l + rad} ${arc(l, b - rad)} V ${t + rad} ${arc(l + rad, t)}`;
  const rightRound = () => `H ${r - rad} ${arc(r, t + rad)} V ${b - rad} ${arc(r - rad, b)}`;
  if (place === "only") return `M ${l + rad} ${t} ${rightRound()} ${leftRound} Z`;
  if (place === "start") return `M ${l + rad} ${t} H ${r - notch} L ${r} ${mid} L ${r - notch} ${b} ${leftRound} Z`;
  if (place === "end") return `M ${l} ${t} ${rightRound()} H ${l} L ${l + notch} ${mid} Z`;
  return `M ${l} ${t} H ${r - notch} L ${r} ${mid} L ${r - notch} ${b} H ${l} L ${l + notch} ${mid} Z`;
}

export function CrumbOutline({ place }: { place: CrumbPlace }) {
  const ref = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ w: 0, h: 36, r: 0 });

  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const read = () => {
      const label =
        host.querySelector<HTMLElement>("[data-crumb-label]") ?? host.querySelector<HTMLElement>(`.${styles.crumbLabel}`);
      const css = label ? getComputedStyle(label) : null;
      const corners = css
        ? [css.borderTopLeftRadius, css.borderTopRightRadius, css.borderBottomRightRadius, css.borderBottomLeftRadius]
        : [];
      const r = Math.max(0, ...corners.map((value) => parseFloat(value) || 0));
      setBox({ w: host.clientWidth, h: host.clientHeight, r });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  if (box.w < 8) return <svg ref={ref} className={styles.crumbOutline} aria-hidden="true" />;
  return (
    <svg ref={ref} className={styles.crumbOutline} viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
      <path
        d={crumbOutlinePath(place, box.w, box.h, box.r)}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function nextBookingStatus(type: BookingType, status: BookingStatus, offer: BookingOffer = "rent"): BookingStatus | null {
  const path = fulfillmentPath(type, offer);
  const index = path.indexOf(status);
  if (index < 0 || index >= path.length - 1) return null;
  return path[index + 1] ?? null;
}

export function nextOfflineStatus(status: BookingStatus, offer: BookingOffer = "rent"): BookingStatus | null {
  return nextBookingStatus("offline", status, offer);
}

type Branch = { left: number; path: string; width: number; height: number };

export function BookingStatusStepper({
  type,
  status,
  paid = true,
  offer = "rent",
  seen = [],
  next = null,
  onNext,
  onCancel,
  busy = false,
}: {
  type: BookingType;
  status: BookingStatus;
  paid?: boolean;
  offer?: BookingOffer;
  seen?: readonly BookingStatus[];
  next?: BookingStatus | null;
  onNext?: (status: BookingStatus) => void;
  /** When set, a cancelled crumb branches on a second line. */
  onCancel?: () => void;
  busy?: boolean;
}) {
  const steps = statusSteps(type, status, paid, offer, seen);
  const navRef = useRef<HTMLElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLDivElement>(null);
  const [branch, setBranch] = useState<Branch | null>(null);
  const showCancel = Boolean(onCancel) && (status === "requested" || status === "pending" || status === "confirmed");
  const branchFrom = status === "confirmed" ? "confirmed" : status === "requested" ? "requested" : "pending";
  const branchUnder = status === "confirmed" ? "delivered" : status === "pending" ? "confirmed" : "requested";

  useLayoutEffect(() => {
    const flow = flowRef.current;
    if (!showCancel || !flow) {
      setBranch(null);
      return;
    }
    const read = () => {
      const origin = flow.querySelector<HTMLElement>(`li[data-status="${branchFrom}"]`);
      const under = flow.querySelector<HTMLElement>(`li[data-status="${branchUnder}"]`) ?? origin;
      const cancel = cancelRef.current;
      if (!origin || !under || !cancel) return;
      const x = origin.offsetLeft + origin.offsetWidth / 2;
      const y0 = origin.offsetTop + origin.offsetHeight;
      const left = under.offsetLeft;
      const y1 = cancel.offsetTop + cancel.offsetHeight / 2;
      setBranch({
        left,
        path: `M ${x} ${y0} V ${y1} H ${left}`,
        width: flow.scrollWidth,
        height: flow.scrollHeight,
      });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(flow);
    return () => observer.disconnect();
  }, [showCancel, type, status, paid, branchFrom, branchUnder]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const flow = flowRef.current;
    if (!nav || !flow) return;
    const active =
      status === "cancelled" && showCancel
        ? cancelRef.current
        : flow.querySelector<HTMLElement>(`li[data-status="${status}"][data-current="true"]`);
    if (!active) return;
    const reveal = () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const navBox = nav.getBoundingClientRect();
      const activeBox = active.getBoundingClientRect();
      const left = nav.scrollLeft + (activeBox.left - navBox.left) - (nav.clientWidth - activeBox.width) / 2;
      const max = Math.max(0, nav.scrollWidth - nav.clientWidth);
      nav.scrollTo({ left: Math.min(max, Math.max(0, left)), behavior: reduce ? "auto" : "smooth" });
    };
    reveal();
    const frame = requestAnimationFrame(reveal);
    return () => cancelAnimationFrame(frame);
  }, [status, type, paid, showCancel, branch]);

  return (
    <div className={styles.statusTrack}>
      <nav ref={navRef} aria-label="Booking status">
        <div ref={flowRef} className={styles.crumbFlow}>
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
                        data-crumb-label
                        className={`${styles.crumbLabel} ${styles.crumbButton}`}
                        disabled={busy}
                        onClick={() => onNext?.(step)}
                      >
                        <BookingStatusIcon status={step} />
                        <span>{step}</span>
                      </button>
                    ) : (
                      <span data-crumb-label className={styles.crumbLabel} aria-current={current ? "step" : undefined}>
                        <BookingStatusIcon status={step} />
                        <span>{step}</span>
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          {showCancel ? (
            <>
              {branch ? (
                <svg
                  className={styles.crumbBranchLine}
                  width={branch.width}
                  height={branch.height}
                  viewBox={`0 0 ${branch.width} ${branch.height}`}
                  aria-hidden="true"
                >
                  <path d={branch.path} fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              ) : null}
              <div className={styles.crumbBranch} style={{ paddingLeft: branch?.left ?? 0 }}>
                <div ref={cancelRef} className={styles.crumb} data-status="cancelled" data-place="end" data-next="true">
                  <span className={styles.crumbShape}>
                    <button
                      type="button"
                      data-crumb-label
                      className={`${styles.crumbLabel} ${styles.crumbButton}`}
                      disabled={busy}
                      onClick={() => onCancel?.()}
                    >
                      <BookingStatusIcon status="cancelled" />
                      <span>cancelled</span>
                    </button>
                  </span>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </nav>
      <button
        type="button"
        className={styles.statusDetails}
        onClick={() => openAppPath(bookingsStatusesPath(status, type))}
      >
        status details
      </button>
    </div>
  );
}
