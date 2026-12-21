"use client";

import { useState } from "react";
import { rentalDayAllowed } from "@/lib/bookings";
import { todayIso } from "@/lib/deskDate";
import { Icon } from "@/components/Icon";
import styles from "./RentalCalendar.module.css";

type Props = {
  start: string;
  end: string;
  /** When set, days outside the 90-day window around this delivery day stay disabled. */
  limitFrom?: string;
  onPick: (day: string) => void;
};

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function isoFromParts(year: number, month: number, day: number): string {
  return todayIso(new Date(year, month, day));
}

function monthLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(year, month, 1));
}

function displayDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(year, month - 1, day),
  );
}

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const next = new Date(year, month + delta, 1);
  return { year: next.getFullYear(), month: next.getMonth() };
}

function weeks(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let index = 0; index < first; index += 1) cells.push(null);
  for (let day = 1; day <= count; day += 1) cells.push(isoFromParts(year, month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) rows.push(cells.slice(index, index + 7));
  return rows;
}

function MonthGrid({
  year,
  month,
  start,
  end,
  today,
  limitFrom,
  onPick,
}: {
  year: number;
  month: number;
  start: string;
  end: string;
  today: string;
  limitFrom: string;
  onPick: (day: string) => void;
}) {
  return (
    <div className={styles.monthBlock}>
      <p className={styles.month}>{monthLabel(year, month)}</p>
      <div className={styles.weekdays} aria-hidden>
        {weekdayLabels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className={styles.grid}>
        {weeks(year, month).map((row) =>
          row.map((day, index) => {
            if (!day) return <span key={`empty-${year}-${month}-${index}`} />;
            const past = day < today;
            const beyond = Boolean(limitFrom && !rentalDayAllowed(limitFrom, day));
            const sameDay = Boolean(start && end && start === end && day === start);
            const edge = day === start || day === end;
            const between = Boolean(start && end && day > start && day < end);
            const range = sameDay
              ? "start"
              : start && end && day === start
                ? "start"
                : start && end && day === end
                  ? "end"
                  : between
                    ? "between"
                    : "none";
            return (
              <button
                key={day}
                type="button"
                className={styles.day}
                disabled={past || beyond}
                data-edge={edge ? "true" : "false"}
                data-between={between ? "true" : "false"}
                data-range={range}
                aria-pressed={edge}
                aria-label={displayDate(day)}
                onClick={() => onPick(day)}
              >
                <span className={styles.mark}>{Number(day.slice(8))}</span>
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

/** Two months on a wide panel, stacked on a phone. Delivery and pickup stay highlighted with the days between them. */
export function RentalCalendar({ start, end, limitFrom = "", onPick }: Props) {
  const today = todayIso();
  const anchor = start || today;
  const initial = anchor.split("-").map(Number);
  const [cursor, setCursor] = useState({ year: initial[0], month: initial[1] - 1 });
  const todayParts = today.split("-").map(Number);
  const earliest = { year: todayParts[0], month: todayParts[1] - 1 };
  const latest = addMonths(todayParts[0], todayParts[1] - 1, 18);
  const second = addMonths(cursor.year, cursor.month, 1);
  const atStart = cursor.year === earliest.year && cursor.month === earliest.month;
  const atEnd = second.year === latest.year && second.month === latest.month;

  function shift(delta: number) {
    setCursor(addMonths(cursor.year, cursor.month, delta));
  }

  return (
    <div className={styles.calendar}>
      <div className={styles.monthBar}>
        <button type="button" className={styles.shift} onClick={() => shift(-1)} disabled={atStart} aria-label="Previous">
          <Icon name="chevron-left" size={18} />
        </button>
        <p className={styles.barMonth}>{monthLabel(cursor.year, cursor.month)}</p>
        <p className={styles.barMonth}>{monthLabel(second.year, second.month)}</p>
        <button type="button" className={styles.shift} onClick={() => shift(1)} disabled={atEnd} aria-label="Next">
          <Icon name="chevron-right" size={18} />
        </button>
      </div>
      <div className={styles.months}>
        <MonthGrid
          year={cursor.year}
          month={cursor.month}
          start={start}
          end={end}
          today={today}
          limitFrom={limitFrom}
          onPick={onPick}
        />
        <MonthGrid
          year={second.year}
          month={second.month}
          start={start}
          end={end}
          today={today}
          limitFrom={limitFrom}
          onPick={onPick}
        />
      </div>
    </div>
  );
}
