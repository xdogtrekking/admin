"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { rupees } from "@/lib/bookings";
import { Shimmer } from "@/components/Shimmer";
import { useStaffGate } from "@/components/StaffShell";
import {
  analyticsCollections,
  analyticsMoneyIds,
  collectionLabel,
  loadAnalytics,
  moneyLabel,
  monthMetricIds,
  monthLabel,
  monthMetricValue,
  monthReport,
  utcMonthRef,
  type AnalyticsSnapshot,
  type MonthRef,
} from "@/lib/analytics/metrics";
import { DailyBookingsChart } from "./DailyBookingsChart";
import { MonthPicker } from "./MonthPicker";
import styles from "./AnalyticsMetrics.module.css";

type LoadState = { status: "loading" } | { status: "ready"; data: AnalyticsSnapshot } | { status: "error" };

function CountStory({
  label,
  holding,
  failed,
  value,
}: {
  label: string;
  holding: boolean;
  failed: boolean;
  value: number | null;
}) {
  return (
    <li className={styles.story}>
      <span className={styles.ring} aria-hidden={holding ? true : undefined}>
        <span className={styles.circle}>
          {holding ? (
            <Shimmer className={styles.holdCount} />
          ) : failed || value == null ? (
            <span className={styles.countError} title="Could not load this count.">
              —
            </span>
          ) : (
            <span className={styles.countValue}>{value}</span>
          )}
        </span>
      </span>
      <span className={styles.storyLabel}>{label}</span>
    </li>
  );
}

export function AnalyticsMetrics() {
  const gate = useStaffGate();
  const monthLabelId = useId();
  const [month, setMonth] = useState<MonthRef>(() => utcMonthRef());
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    if (gate !== "ready") return;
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
  }, [gate]);

  const holding = state.status === "loading";
  const failed = state.status === "error";
  const data = state.status === "ready" ? state.data : null;
  const collections = new Map((data?.collections ?? []).map((row) => [row.id, row.value]));
  const money = new Map((data?.money ?? []).map((row) => [row.id, row.value]));
  const report = useMemo(() => (data ? monthReport(data.bookings, month) : null), [data, month]);

  return (
    <div className={styles.page}>
      <ul className={styles.counts} aria-label="Counts" aria-busy={holding ? "true" : undefined}>
        {analyticsCollections.map((id) => (
          <CountStory
            key={id}
            label={collectionLabel(id)}
            holding={holding}
            failed={failed}
            value={collections.get(id) ?? null}
          />
        ))}
      </ul>

      <div className={styles.monthRow}>
        <p id={monthLabelId} className={styles.monthCaption}>
          Month
        </p>
        <MonthPicker value={month} labelledBy={monthLabelId} onChange={setMonth} />
      </div>

      <ul className={styles.metrics} aria-label="Month report" aria-busy={holding ? "true" : undefined}>
        {monthMetricIds.map((id) => (
          <li key={id} className={styles.card}>
            <p className={styles.label}>{id}</p>
            {holding ? (
              <Shimmer className={styles.holdValue} />
            ) : failed || !report ? (
              <p className={styles.error}>Could not load this amount.</p>
            ) : (
              <p className={styles.value}>{monthMetricValue(id, report)}</p>
            )}
          </li>
        ))}
      </ul>

      <DailyBookingsChart report={report} monthLabel={monthLabel(month)} holding={holding} failed={failed} />

      <ul className={styles.metrics} aria-label="Money" aria-busy={holding ? "true" : undefined}>
        {analyticsMoneyIds.map((id) => (
          <li key={id} className={styles.card}>
            <p className={styles.label}>{moneyLabel(id)}</p>
            {holding ? (
              <Shimmer className={styles.holdValue} />
            ) : failed ? (
              <p className={styles.error}>Could not load this amount.</p>
            ) : (
              <p className={styles.value}>{rupees(money.get(id) ?? 0)}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
