"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import {
  bookingTimeLabel,
  handoverEndName,
  handoverStartName,
  rentalDays,
  rentalDayAllowed,
  rentalWithinLimit,
} from "@/lib/bookings";
import { Icon } from "@/components/Icon";
import { RentalCalendar } from "./RentalCalendar";
import desk from "./bookings.module.css";
import styles from "./BookingDates.module.css";

function shortDate(value: string): string {
  if (!value) return "Select";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(
    new Date(year, month - 1, day),
  );
}

function dayCountLabel(days: number | null): string {
  if (!days) return "";
  return days === 1 ? "1 day" : `${days} days`;
}

function orderedRange(first: string, second: string): { start: string; end: string } {
  return first <= second ? { start: first, end: second } : { start: second, end: first };
}

function boxWhen(day: string, time: string): string {
  if (!day) return "Select";
  return time ? `${day} ${bookingTimeLabel(time)}` : day;
}

/** Storefront rental date picker. Draft taps stay in the panel until confirm. */
export function BookingDates({
  start,
  end,
  deliveryTime = "",
  pickupTime = "",
  appearance = "pill",
  handover = "",
  onChange,
}: {
  start: string;
  end: string;
  deliveryTime?: string;
  pickupTime?: string;
  appearance?: "pill" | "boxes";
  handover?: string;
  onChange: (next: { start: string; end: string }) => void;
}) {
  const startName = handoverStartName(handover);
  const endName = handoverEndName(handover);
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");
  const [picking, setPicking] = useState<"delivery" | "pickup">("delivery");
  const [sameDayArmed, setSameDayArmed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const days = rentalDays(start, end);
  const draftDays = rentalDays(draftStart, draftEnd);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  function openPanel(which: "delivery" | "pickup" = "delivery") {
    setDraftStart(start);
    setDraftEnd(end);
    setPicking(which === "pickup" && start ? "pickup" : start && !end ? "pickup" : "delivery");
    setSameDayArmed(which === "pickup" && Boolean(start));
    setOpen(true);
  }

  function clearDraft() {
    setDraftStart("");
    setDraftEnd("");
    setPicking("delivery");
    setSameDayArmed(false);
  }

  function pickDay(day: string) {
    if (draftStart && day === draftStart && !sameDayArmed) {
      clearDraft();
      return;
    }
    if (!draftStart || picking === "delivery" || (draftEnd && !sameDayArmed)) {
      setDraftStart(day);
      setDraftEnd("");
      setPicking("pickup");
      setSameDayArmed(false);
      return;
    }
    if (day === draftStart) {
      setDraftEnd(day);
      setSameDayArmed(false);
      return;
    }
    if (!rentalDayAllowed(draftStart, day)) return;
    const next = orderedRange(draftStart, day);
    setDraftStart(next.start);
    setDraftEnd(next.end);
    setPicking("pickup");
    setSameDayArmed(false);
  }

  function confirm() {
    if (!draftStart || !draftEnd || !draftDays || !rentalWithinLimit(draftStart, draftEnd)) return;
    onChange({ start: draftStart, end: draftEnd });
    setOpen(false);
  }

  function clearRange() {
    clearDraft();
    onChange({ start: "", end: "" });
  }

  const hint = !draftStart
    ? `Tap your ${startName.toLowerCase()} date.`
    : !draftEnd
      ? `Tap your ${endName.toLowerCase()} date.`
      : `${dayCountLabel(draftDays)} rental.`;

  const confirmLabel = !draftStart
    ? `Select ${startName.toLowerCase()} date`
    : !draftEnd
      ? `Select ${endName.toLowerCase()} date`
      : dayCountLabel(draftDays);

  const panel = open ? (
    <div className={styles.layer}>
      <button type="button" className={styles.scrim} aria-label="Dismiss dates" onClick={() => setOpen(false)} />
      <div id={panelId} className={styles.panel} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={styles.handle} aria-hidden />
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            Select rental dates
          </h2>
          <button type="button" className={styles.close} aria-label="Close" onClick={() => setOpen(false)}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className={styles.cards}>
          <button
            type="button"
            className={styles.card}
            data-active={picking === "delivery" ? "true" : "false"}
            onClick={() => {
              setPicking("delivery");
              setSameDayArmed(false);
            }}
          >
            <span className={styles.cardLabel}>{startName} date</span>
            <span className={styles.cardValue}>{shortDate(draftStart)}</span>
          </button>
          <span className={styles.rangeArrow} aria-hidden>
            <Icon name="chevron-right" size={18} />
          </span>
          <button
            type="button"
            className={styles.card}
            data-active={picking === "pickup" ? "true" : "false"}
            onClick={() => {
              if (!draftStart) return;
              setPicking("pickup");
              setSameDayArmed(true);
            }}
          >
            <span className={styles.cardLabel}>{endName} date</span>
            <span className={styles.cardValue}>{shortDate(draftEnd)}</span>
          </button>
        </div>
        <p className={styles.hint}>{hint}</p>
        <RentalCalendar
          start={draftStart}
          end={draftEnd}
          limitFrom={draftStart && !draftEnd ? draftStart : ""}
          onPick={pickDay}
        />
        <div className={styles.confirmBar}>
          <button
            type="button"
            className={styles.clear}
            disabled={!draftStart && !draftEnd && !start && !end}
            onClick={clearRange}
          >
            Clear
          </button>
          <button type="button" className={styles.confirm} disabled={!draftDays} onClick={confirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className={styles.root}>
      {appearance === "boxes" ? (
        <div className={desk.dateCard}>
          <button
            type="button"
            className={desk.datePoint}
            aria-expanded={open}
            aria-controls={panelId}
            aria-haspopup="dialog"
            onClick={() => openPanel("delivery")}
          >
            <span className={desk.dateLabel}>{startName}</span>
            <span className={desk.dateValue}>{boxWhen(start, deliveryTime)}</span>
          </button>
          <span className={desk.dateJoin} aria-hidden>
            →
          </span>
          <button
            type="button"
            className={desk.datePoint}
            aria-expanded={open}
            aria-controls={panelId}
            aria-haspopup="dialog"
            onClick={() => openPanel("pickup")}
          >
            <span className={desk.dateLabel}>{endName}</span>
            <span className={desk.dateValue}>{boxWhen(end, pickupTime)}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={styles.trigger}
          aria-expanded={open}
          aria-controls={panelId}
          aria-haspopup="dialog"
          onClick={() => openPanel()}
        >
          <span className={styles.slot}>
            <span className={styles.slotLabel}>{startName} date</span>
            <span className={styles.slotValue}>{start ? shortDate(start) : "Select"}</span>
          </span>
          <span className={styles.rangeArrow} aria-hidden>
            <Icon name="chevron-right" size={18} />
          </span>
          <span className={styles.slot}>
            <span className={styles.slotLabel}>{endName} date</span>
            <span className={styles.slotValue}>{end ? shortDate(end) : "Select"}</span>
          </span>
          <span className={styles.badge}>
            {days ? <span aria-hidden>{days}</span> : <Icon name="edit" size={18} />}
            <span className={styles.sr}>{days ? dayCountLabel(days) : "Edit"}</span>
          </span>
        </button>
      )}
      {mounted && panel ? createPortal(panel, document.body) : null}
    </div>
  );
}
