"use client";

import { useEffect, useState } from "react";
import { Shimmer } from "@/components/Shimmer";
import {
  analyticsMetricQueries,
  loadAnalyticsMetrics,
  metricLabel,
  type AnalyticsMetricId,
  type AnalyticsMetricValue,
} from "@/lib/analytics/metrics";
import styles from "./AnalyticsMetrics.module.css";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; metrics: AnalyticsMetricValue[] }
  | { status: "error" };

export function AnalyticsMetrics() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    void loadAnalyticsMetrics().then(
      (metrics) => {
        if (!cancelled) setState({ status: "ready", metrics });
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
  const byId = new Map((state.status === "ready" ? state.metrics : []).map((row) => [row.id, row.value]));

  return (
    <ul className={styles.metrics} aria-label="Counts" aria-busy={holding ? "true" : undefined}>
      {analyticsMetricQueries.map((query) => (
        <li key={query.id} className={styles.card}>
          {holding ? (
            <>
              <Shimmer className={styles.holdLabel} />
              <Shimmer className={styles.holdValue} />
            </>
          ) : failed ? (
            <>
              <p className={styles.label}>{metricLabel(query.id)}</p>
              <p className={styles.error}>Could not load this count.</p>
            </>
          ) : (
            <MetricFace id={query.id} value={byId.get(query.id) ?? 0} />
          )}
        </li>
      ))}
    </ul>
  );
}

function MetricFace({ id, value }: { id: AnalyticsMetricId; value: number }) {
  return (
    <>
      <p className={styles.label}>{metricLabel(id)}</p>
      <p className={styles.value}>{value}</p>
    </>
  );
}
