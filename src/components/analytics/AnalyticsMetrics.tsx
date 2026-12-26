"use client";

import { useEffect, useState } from "react";
import { rupees } from "@/lib/bookings";
import { Shimmer } from "@/components/Shimmer";
import {
  analyticsCountQueries,
  analyticsMoneyIds,
  countLabel,
  loadAnalytics,
  moneyLabel,
  type AnalyticsSnapshot,
} from "@/lib/analytics/metrics";
import styles from "./AnalyticsMetrics.module.css";

type LoadState = { status: "loading" } | { status: "ready"; data: AnalyticsSnapshot } | { status: "error" };

export function AnalyticsMetrics() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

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
  const money = new Map((data?.money ?? []).map((row) => [row.id, row.value]));

  return (
    <div className={styles.page}>
      <ul className={styles.metrics} aria-label="Bookings" aria-busy={holding ? "true" : undefined}>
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

      <ul className={styles.metrics} aria-label="Money" aria-busy={holding ? "true" : undefined}>
        {analyticsMoneyIds.map((id) => (
          <li key={id} className={styles.card}>
            {holding ? (
              <>
                <Shimmer className={styles.holdLabel} />
                <Shimmer className={styles.holdValue} />
              </>
            ) : failed ? (
              <>
                <p className={styles.label}>{moneyLabel(id)}</p>
                <p className={styles.error}>Could not load this amount.</p>
              </>
            ) : (
              <>
                <p className={styles.label}>{moneyLabel(id)}</p>
                <p className={styles.value}>{rupees(money.get(id) ?? 0)}</p>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
