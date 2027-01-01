"use client";

import { useState } from "react";
import { Shimmer } from "@/components/Shimmer";
import type { MonthReport } from "@/lib/analytics/metrics";
import styles from "./DailyBookingsChart.module.css";

function dayTitle(report: MonthReport, day: number): string {
  return new Date(Date.UTC(report.year, report.month, day)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function axisMax(peak: number): number {
  if (peak <= 0) return 1;
  if (peak <= 4) return 4;
  const step = peak <= 10 ? 2 : peak <= 20 ? 5 : 10;
  return Math.ceil(peak / step) * step;
}

function showDayLabel(day: number, last: number): boolean {
  if (day === 1 || day === last) return true;
  if (day % 5 !== 0) return false;
  return last - day >= 3;
}

export function DailyBookingsChart({
  report,
  monthLabel,
  holding,
  failed,
}: {
  report: MonthReport | null;
  monthLabel: string;
  holding: boolean;
  failed: boolean;
}) {
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const days = report?.days ?? Array.from({ length: 31 }, (_, index) => ({ day: index + 1, bookings: 0 }));
  const peak = report?.peakBookings ?? 0;
  const max = holding ? 4 : axisMax(peak);
  const mid = max / 2;
  const active = days.find((row) => row.day === activeDay) ?? null;
  const last = days.length;

  return (
    <section className={styles.panel} aria-label="Daily bookings trend" aria-busy={holding ? "true" : undefined}>
      <div className={styles.head}>
        <h2 className={styles.title}>Daily bookings trend</h2>
        <p className={styles.month}>{report?.monthLabel ?? monthLabel}</p>
      </div>

      {failed ? <p className={styles.error}>Could not load daily bookings.</p> : null}

      <div className={styles.plot}>
        <div className={styles.axis} aria-hidden="true">
          <span>{max}</span>
          <span>{Number.isInteger(mid) ? mid : mid.toFixed(1)}</span>
          <span>0</span>
        </div>
        <div className={styles.bars}>
          {days.map((row) => {
            const height = holding ? 28 : row.bookings === 0 ? 3 : Math.max(6, Math.round((row.bookings / max) * 100));
            const isPeak = Boolean(report && report.peakBookings > 0 && row.bookings === report.peakBookings);
            const isActive = activeDay === row.day;
            return (
              <button
                key={row.day}
                type="button"
                className={styles.col}
                data-peak={isPeak ? "true" : "false"}
                data-active={isActive ? "true" : "false"}
                disabled={holding || failed || !report}
                aria-label={
                  report
                    ? `${dayTitle(report, row.day)}: ${row.bookings} bookings, ${row.bookings} entries`
                    : `Day ${row.day}`
                }
                onMouseEnter={() => setActiveDay(row.day)}
                onMouseLeave={() => setActiveDay((current) => (current === row.day ? null : current))}
                onFocus={() => setActiveDay(row.day)}
                onBlur={() => setActiveDay((current) => (current === row.day ? null : current))}
                onClick={() => setActiveDay(row.day)}
              >
                {isActive && report && !holding ? (
                  <span className={styles.tip} role="tooltip">
                    <span className={styles.tipDay}>{dayTitle(report, row.day)}</span>
                    <span className={styles.tipValue}>{row.bookings} bookings</span>
                    <span className={styles.tipEntries}>{row.bookings} entries</span>
                  </span>
                ) : null}
                <span className={styles.track}>
                  <span className={styles.bar} style={{ height: `${height}%` }} />
                </span>
                <span className={styles.day} data-show={showDayLabel(row.day, last) ? "true" : "false"}>
                  {row.day}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {holding ? (
        <Shimmer className={styles.holdFoot} />
      ) : failed || !report ? (
        <p className={styles.foot}>Peak day unavailable.</p>
      ) : report.peakDay == null ? (
        <p className={styles.foot}>Peak day: none this month.</p>
      ) : (
        <p className={styles.foot}>
          Peak day: {report.peakDay} {report.monthLabel.split(" ")[0]} · {report.peakBookings}{" "}
          {report.peakBookings === 1 ? "booking" : "bookings"}
        </p>
      )}
      {active && report && !holding ? (
        <p className={styles.live} aria-live="polite">
          {dayTitle(report, active.day)} · {active.bookings} bookings · {active.bookings} entries
        </p>
      ) : null}
    </section>
  );
}
