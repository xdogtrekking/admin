"use client";

import { useEffect, useState } from "react";
import { Shimmer } from "@/components/Shimmer";
import {
  dashboardMetricQueries,
  loadDashboardMetrics,
  metricLabel,
  type DashboardMetricId,
  type DashboardMetricValue,
} from "@/lib/dashboard/metrics";
import styles from "./DashboardMetrics.module.css";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; metrics: DashboardMetricValue[] }
  | { status: "error" };

export function DashboardMetrics({ pending = false }: { pending?: boolean }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    if (pending) return;
    let cancelled = false;
    setState({ status: "loading" });
    void loadDashboardMetrics().then(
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
  }, [pending]);

  const holding = pending || state.status === "loading";
  const failed = !pending && state.status === "error";
  const byId = new Map((state.status === "ready" ? state.metrics : []).map((row) => [row.id, row.value]));

  return (
    <ul className={styles.metrics} aria-label="Counts" aria-busy={holding ? "true" : undefined}>
      {dashboardMetricQueries.map((query) => (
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

function MetricFace({ id, value }: { id: DashboardMetricId; value: number }) {
  return (
    <>
      <p className={styles.label}>{metricLabel(id)}</p>
      <p className={styles.value}>{value}</p>
    </>
  );
}
