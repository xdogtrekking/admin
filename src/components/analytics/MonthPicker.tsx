"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/Icon";
import { compareMonth, monthLabel, utcMonthRef, type MonthRef } from "@/lib/analytics/metrics";
import styles from "./MonthPicker.module.css";

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function MonthPicker({
  value,
  labelledBy,
  onChange,
}: {
  value: MonthRef;
  labelledBy: string;
  onChange: (next: MonthRef) => void;
}) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(value.year);
  const [cursor, setCursor] = useState(value.month);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridId = useId();
  const current = utcMonthRef();
  const label = monthLabel(value);

  function openPicker() {
    setYear(value.year);
    setCursor(value.month);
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
    if (!open) return;
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-month="${cursor}"]`)?.focus();
  }, [open, cursor, year]);

  function close(focusTrigger: boolean) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  function pick(month: number) {
    const next = { year, month };
    if (compareMonth(next, current) > 0) return;
    onChange(next);
    close(true);
  }

  function onGridKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    const step =
      event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" ? -3 : event.key === "ArrowDown" ? 3 : 0;
    if (!step) return;
    event.preventDefault();
    const next = Math.min(11, Math.max(0, cursor + step));
    setCursor(next);
  }

  return (
    <div ref={rootRef} className={styles.root} data-open={open ? "true" : "false"}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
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
        <span>{label}</span>
      </button>
      {open ? (
        <div
          id={gridId}
          className={styles.popover}
          role="dialog"
          aria-modal="false"
          aria-label="Choose month"
          onKeyDown={onGridKey}
        >
          <div className={styles.year}>
            <button type="button" className={styles.step} aria-label="Previous year" onClick={() => setYear((value) => value - 1)}>
              <Icon name="chevron-left" size={16} />
            </button>
            <p className={styles.yearLabel}>{year}</p>
            <button
              type="button"
              className={styles.step}
              aria-label="Next year"
              disabled={year >= current.year}
              onClick={() => setYear((value) => Math.min(current.year, value + 1))}
            >
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
          <div className={styles.grid} role="grid" aria-label={String(year)}>
            {Array.from({ length: 4 }, (_, row) => (
              <div key={row} className={styles.row} role="row">
                {monthNames.slice(row * 3, row * 3 + 3).map((name, index) => {
                  const month = row * 3 + index;
                  const selected = year === value.year && month === value.month;
                  const future = compareMonth({ year, month }, current) > 0;
                  return (
                    <button
                      key={name}
                      type="button"
                      className={styles.month}
                      role="gridcell"
                      data-month={month}
                      data-selected={selected ? "true" : "false"}
                      data-current={year === current.year && month === current.month ? "true" : "false"}
                      aria-selected={selected}
                      disabled={future}
                      tabIndex={month === cursor ? 0 : -1}
                      onClick={() => pick(month)}
                    >
                      {name}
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
