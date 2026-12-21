import { collection, getCountFromServer } from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebase";

/** v1 ids. Add later metrics here. Docs: features/admin-analytics.md */
export type DashboardMetricId = "users" | "products";

export interface DashboardMetricQuery {
  id: DashboardMetricId;
  collection: "customers" | "products";
}

export interface DashboardMetricValue {
  id: DashboardMetricId;
  value: number;
}

/** Named-query registry. A later metric is a new row. */
export const dashboardMetricQueries: DashboardMetricQuery[] = [
  { id: "users", collection: "customers" },
  { id: "products", collection: "products" },
];

export function metricLabel(id: DashboardMetricId): string {
  if (id === "users") return "Users";
  if (id === "products") return "Products";
  return id;
}

/** Collection count via getCountFromServer. No aggregation doc, no full scan. */
export async function loadDashboardMetrics(): Promise<DashboardMetricValue[]> {
  const db = getFirebaseFirestore();
  return Promise.all(
    dashboardMetricQueries.map(async (query) => {
      const snap = await getCountFromServer(collection(db, query.collection));
      return { id: query.id, value: snap.data().count };
    }),
  );
}
