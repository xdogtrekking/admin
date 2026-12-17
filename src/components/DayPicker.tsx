"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "./Icon";
import { isIsoDate, parseIso, shiftIso, shortDate, todayIso } from "@/lib/deskDate";
import styles from "./DayPicker.module.css";

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function monthCells(year: number, month: number): string[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return todayIso(date);
  });
}

export function DayPicker({
  value,
  labelledBy,
  onChange,
}: {
  value: string | null;
  labelledBy: string;
  onChange: (iso: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(value ?? "");
  const [view, setView] = useState(() => {
    const date = value && isIsoDate(value) ? parseIso(value) : new Date();
    return { year: date.getFullYear(), month: date.getMonth() };
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridId = useId();
  const today = todayIso();
  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  function openPicker() {
    const current = value && isIsoDate(value) ? value : today;
    const date = parseIso(current);
    setCursor(current);
    setView({ year: date.getFullYear(), month: date.getMonth() });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node) || !rootRef.current?.contains(target)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    if (!open || !cursor) return;
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${cursor}"]`)?.focus();
  }, [open, cursor]);

  function close(focusTrigger: boolean) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  function pick(iso: string) {
    onChange(iso);
    close(true);
  }

  function shiftView(delta: number) {
    const date = new Date(view.year, view.month + delta, 1);
    setView({ year: date.getFullYear(), month: date.getMonth() });
  }

  function onGridKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    const step =
      event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : 0;
    if (!step || !(event.target instanceof HTMLElement) || !event.target.dataset.iso) return;
    event.preventDefault();
    const next = shiftIso(cursor || today, step);
    const date = parseIso(next);
    setCursor(next);
    setView({ year: date.getFullYear(), month: date.getMonth() });
  }

  const cells = monthCells(view.year, view.month);

  return (
    <div ref={rootRef} className={styles.root} data-open={open ? "true" : "false"}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        disabled={!value}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={gridId}
        aria-labelledby={labelledBy}
        onClick={() => {
          if (open) close(false);
          else openPicker();
        }}
      >
        <Icon name="calendar" size={16} />
        <span>{value ? shortDate(value) : "Date"}</span>
      </button>
      {open ? (
        <div
          id={gridId}
          className={styles.popover}
          role="dialog"
          aria-modal="false"
          aria-label={monthLabel}
          onKeyDown={onGridKey}
        >
          <div className={styles.month}>
            <button type="button" className={styles.step} aria-label="Previous month" onClick={() => shiftView(-1)}>
              <Icon name="chevron-left" size={16} />
            </button>
            <p className={styles.monthLabel}>{monthLabel}</p>
            <button type="button" className={styles.step} aria-label="Next month" onClick={() => shiftView(1)}>
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
          <div className={styles.grid} role="grid" aria-label={monthLabel}>
            <div className={styles.row} role="row">
              {weekdays.map((day) => (
                <div key={day} className={styles.weekday} role="columnheader">
                  {day}
                </div>
              ))}
            </div>
            {Array.from({ length: 6 }, (_, week) => (
              <div key={week} className={styles.row} role="row">
                {cells.slice(week * 7, week * 7 + 7).map((iso) => {
                  const date = parseIso(iso);
                  const outside = date.getMonth() !== view.month;
                  const selected = iso === value;
                  return (
                    <button
                      key={iso}
                      type="button"
                      className={styles.day}
                      role="gridcell"
                      data-iso={iso}
                      data-selected={selected ? "true" : "false"}
                      data-today={iso === today ? "true" : "false"}
                      data-outside={outside ? "true" : "false"}
                      aria-selected={selected}
                      aria-current={iso === today ? "date" : undefined}
                      tabIndex={iso === cursor ? 0 : -1}
                      onClick={() => pick(iso)}
                    >
                      {date.getDate()}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
