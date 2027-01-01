"use client";

import { useState } from "react";
import { Shimmer } from "@/components/Shimmer";
import { bookedRevenueAmount, dayHoverLabel, type MonthReport } from "@/lib/analytics/metrics";
import styles from "./DailyBookingsChart.module.css";

function axisMax(peak: number): number {
  if (peak <= 0) return 1;
  if (peak <= 4) return 4;
  const step = peak <= 1000 ? 500 : peak <= 10000 ? 1000 : 5000;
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
  const days = report?.days ?? Array.from({ length: 31 }, (_, index) => ({ day: index + 1, bookings: 0, revenue: 0 }));
  const peak = report?.peakRevenue ?? 0;
  const max = holding ? 4 : axisMax(peak);
  const mid = max / 2;
  const active = days.find((row) => row.day === activeDay) ?? null;
  const last = days.length;
  const hover =
    active && report && !holding
      ? dayHoverLabel({ year: report.year, month: report.month }, active.day, active.revenue, active.bookings)
      : "\u00a0";

  return (
    <section className={styles.panel} aria-label="Daily Revenue" aria-busy={holding ? "true" : undefined}>
      <div className={styles.head}>
        <h2 className={styles.title}>Daily Revenue</h2>
        <p className={styles.month}>{report?.monthLabel ?? monthLabel}</p>
      </div>

      {failed ? <p className={styles.error}>Could not load daily revenue.</p> : null}

      <div className={styles.plot}>
        <div className={styles.axis} aria-hidden="true">
          <span>{holding ? max : bookedRevenueAmount(max)}</span>
          <span>{holding ? mid : bookedRevenueAmount(mid)}</span>
          <span>{holding ? 0 : bookedRevenueAmount(0)}</span>
        </div>
        <div
          className={styles.bars}
          onMouseLeave={() => setActiveDay(null)}
        >
          {days.map((row) => {
            const height = holding ? 28 : row.revenue === 0 ? 3 : Math.max(6, Math.round((row.revenue / max) * 100));
            const isPeak = Boolean(report && report.peakRevenue > 0 && row.revenue === report.peakRevenue);
            const isActive = activeDay === row.day;
            const label =
              report && !holding
                ? dayHoverLabel({ year: report.year, month: report.month }, row.day, row.revenue, row.bookings)
                : `Day ${row.day}`;
            return (
              <button
                key={row.day}
                type="button"
                className={styles.col}
                data-peak={isPeak ? "true" : "false"}
                data-active={isActive ? "true" : "false"}
                disabled={holding || failed || !report}
                aria-label={label}
                onMouseEnter={() => setActiveDay(row.day)}
                onFocus={() => setActiveDay(row.day)}
                onBlur={() => setActiveDay((current) => (current === row.day ? null : current))}
                onClick={() => setActiveDay(row.day)}
              >
                {isActive && report && !holding ? (
                  <span className={styles.tip} role="tooltip">
                    {label}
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

      <p className={styles.hover} aria-live="polite">
        {hover}
      </p>

      {holding ? (
        <Shimmer className={styles.holdFoot} />
      ) : failed || !report ? (
        <p className={styles.foot}>Peak day unavailable.</p>
      ) : report.peakDay == null ? (
        <p className={styles.foot}>Peak day: none this month.</p>
      ) : (
        <p className={styles.foot}>
          Peak day: {report.peakDay} {report.monthLabel.split(" ")[0]} · {bookedRevenueAmount(report.peakRevenue)}
        </p>
      )}
    </section>
  );
}
