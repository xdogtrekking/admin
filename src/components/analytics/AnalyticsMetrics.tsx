"use client";

import { useEffect, useState } from "react";
import { rupees } from "@/lib/bookings";
import { Shimmer } from "@/components/Shimmer";
import {
  analyticsCountQueries,
  countLabel,
  loadAnalytics,
  moneyLabel,
  type AnalyticsSnapshot,
  type DayRevenue,
  type RankRow,
} from "@/lib/analytics/metrics";
import styles from "./AnalyticsMetrics.module.css";

type LoadState = { status: "loading" } | { status: "ready"; data: AnalyticsSnapshot } | { status: "error" };

export function AnalyticsMetrics() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [hoverDay, setHoverDay] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    void loadAnalytics().then(
      (data) => {
        if (!cancelled) setState({ status: "ready", data });
      },
      () => {
        if (!cancelled) setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const holding = state.status === "loading";
  const failed = state.status === "error";
  const data = state.status === "ready" ? state.data : null;
  const counts = new Map((data?.counts ?? []).map((row) => [row.id, row.value]));
  const hover = data?.days.find((row) => row.day === hoverDay) ?? null;
  const peak = Math.max(1, ...(data?.days.map((row) => Math.max(row.online, row.offline)) ?? [1]));

  return (
    <div className={styles.page}>
      <ul className={styles.metrics} aria-label="Counts" aria-busy={holding ? "true" : undefined}>
        {analyticsCountQueries.map((query) => (
          <li key={query.id} className={styles.card}>
            {holding ? (
              <>
                <Shimmer className={styles.holdLabel} />
                <Shimmer className={styles.holdValue} />
              </>
            ) : failed ? (
              <>
                <p className={styles.label}>{countLabel(query.id)}</p>
                <p className={styles.error}>Could not load this count.</p>
              </>
            ) : (
              <>
                <p className={styles.label}>{countLabel(query.id)}</p>
                <p className={styles.value}>{counts.get(query.id) ?? 0}</p>
              </>
            )}
          </li>
        ))}
      </ul>

      {holding ? (
        <div className={styles.below} aria-busy="true">
          <Shimmer width="40%" />
          <Shimmer width="70%" />
        </div>
      ) : null}

      {failed ? <p className={styles.error}>Could not load booking analytics.</p> : null}

      {data ? (
        <div className={styles.below}>
          <ul className={styles.metrics} aria-label="Money">
            {data.money.map((row) => (
              <li key={row.id} className={styles.card}>
                <p className={styles.label}>{moneyLabel(row.id)}</p>
                <p className={styles.value}>{rupees(row.value)}</p>
              </li>
            ))}
          </ul>

          <ul className={styles.metrics} aria-label="Mix">
            {data.mix.map((group) => (
              <li key={group.id} className={styles.card}>
                <p className={styles.label}>{group.label}</p>
                <ul className={styles.mix}>
                  {group.rows.map((row) => (
                    <li key={row.key} className={styles.mixRow}>
                      <span>{row.key}</span>
                      <span>
                        {group.month ? `${row.month} this month · ${row.total} total` : row.total}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>

          <section className={styles.card} aria-label="Daily paid revenue">
            <p className={styles.label}>Daily paid revenue</p>
            <div className={styles.graph}>
              {data.days.map((row) => (
                <DayBar
                  key={row.day}
                  row={row}
                  peak={peak}
                  active={hoverDay === row.day}
                  onHover={setHoverDay}
                />
              ))}
            </div>
            {hover ? (
              <p className={styles.hover} role="status">
                {hover.day}: online {rupees(hover.online)} · offline {rupees(hover.offline)}
              </p>
            ) : (
              <p className={styles.sub}>Hover a day for online and offline paid revenue.</p>
            )}
          </section>

          <RankTable title="Most-selling products" rows={data.products} />
          <RankTable title="Most-selling combos" rows={data.combos} />
        </div>
      ) : null}
    </div>
  );
}

function DayBar({
  row,
  peak,
  active,
  onHover,
}: {
  row: DayRevenue;
  peak: number;
  active: boolean;
  onHover: (day: string | null) => void;
}) {
  return (
    <button
      type="button"
      className={styles.bar}
      data-active={active ? "true" : "false"}
      aria-label={`${row.day}: online ${rupees(row.online)}, offline ${rupees(row.offline)}`}
      onMouseEnter={() => onHover(row.day)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(row.day)}
      onBlur={() => onHover(null)}
    >
      <span className={styles.pair}>
        <span className={styles.barFill} data-kind="online" style={{ height: `${Math.round((row.online / peak) * 100)}%` }} />
        <span className={styles.barFill} data-kind="offline" style={{ height: `${Math.round((row.offline / peak) * 100)}%` }} />
      </span>
      <span className={styles.barDay}>{row.day.slice(8)}</span>
    </button>
  );
}

function RankTable({ title, rows }: { title: string; rows: RankRow[] }) {
  return (
    <section className={styles.card} aria-label={title}>
      <p className={styles.label}>{title}</p>
      {rows.length === 0 ? (
        <p className={styles.sub}>No paid lines.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Id</th>
              <th>This month</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.id}</td>
                <td>{row.monthQty}</td>
                <td>{row.totalQty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
