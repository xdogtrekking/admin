"use client";

import { useEffect, useState } from "react";
import { rupees } from "@/lib/bookings";
import { Shimmer } from "@/components/Shimmer";
import { useStaffGate } from "@/components/StaffShell";
import {
  analyticsCollections,
  analyticsCountQueries,
  analyticsMoneyIds,
  collectionLabel,
  countLabel,
  loadAnalytics,
  moneyLabel,
  type AnalyticsSnapshot,
} from "@/lib/analytics/metrics";
import styles from "./AnalyticsMetrics.module.css";

type LoadState = { status: "loading" } | { status: "ready"; data: AnalyticsSnapshot } | { status: "error" };

export function AnalyticsMetrics() {
  const gate = useStaffGate();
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
  const counts = new Map((data?.counts ?? []).map((row) => [row.id, row.value]));
  const money = new Map((data?.money ?? []).map((row) => [row.id, row.value]));

  return (
    <div className={styles.page}>
      <ul className={styles.counts} aria-label="Counts" aria-busy={holding ? "true" : undefined}>
        {analyticsCollections.map((id) => {
          const value = collections.get(id);
          const label = collectionLabel(id);
          return (
            <li key={id} className={styles.count}>
              <p className={styles.countLabel}>{label}</p>
              {holding ? (
                <Shimmer className={styles.holdCount} />
              ) : failed || value == null ? (
                <p className={styles.countError} title="Could not load this count.">
                  —
                </p>
              ) : (
                <p className={styles.countValue}>{value}</p>
              )}
            </li>
          );
        })}
        {analyticsCountQueries.map((query) => {
          const label = countLabel(query.id);
          return (
            <li key={query.id} className={styles.count}>
              <p className={styles.countLabel}>{label}</p>
              {holding ? (
                <Shimmer className={styles.holdCount} />
              ) : failed ? (
                <p className={styles.countError} title="Could not load this count.">
                  —
                </p>
              ) : (
                <p className={styles.countValue}>{counts.get(query.id) ?? 0}</p>
              )}
            </li>
          );
        })}
      </ul>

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
