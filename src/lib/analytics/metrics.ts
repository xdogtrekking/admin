import { collection, count, getAggregateFromServer } from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebase";

/** v1 ids. Add later metrics here. Docs: features/admin-analytics.md */
export type AnalyticsMetricId = "users" | "products";

export interface AnalyticsMetricQuery {
  id: AnalyticsMetricId;
  collection: "customers" | "products";
}

export interface AnalyticsMetricValue {
  id: AnalyticsMetricId;
  value: number;
}

/** Named-query registry. A later metric is a new row. */
export const analyticsMetricQueries: AnalyticsMetricQuery[] = [
  { id: "users", collection: "customers" },
  { id: "products", collection: "products" },
];

export function metricLabel(id: AnalyticsMetricId): string {
  if (id === "users") return "Users";
  if (id === "products") return "Products";
  return id;
}

/** Collection count via Firestore aggregate count(). No list, no full scan. */
export async function loadAnalyticsMetrics(): Promise<AnalyticsMetricValue[]> {
  const db = getFirebaseFirestore();
  return Promise.all(
    analyticsMetricQueries.map(async (metric) => {
      const snap = await getAggregateFromServer(collection(db, metric.collection), {
        count: count(),
      });
      return { id: metric.id, value: snap.data().count };
    }),
  );
}
