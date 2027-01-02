import { doc, getDoc, type DocumentSnapshot } from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebase";

/** Display-name lookups may reuse a customer document for this long. */
export const CUSTOMER_DISPLAY_TTL_MS = 5 * 60 * 1000;

type CachedCustomer = {
  exists: boolean;
  data: Record<string, unknown>;
  fetchedAt: number;
};

export type CustomerDisplayDoc = {
  exists: boolean;
  data: Record<string, unknown>;
};

const cache = new Map<string, CachedCustomer>();
const inflight = new Map<string, Promise<CustomerDisplayDoc>>();
const generations = new Map<string, number>();
let cacheGeneration = 0;

function bump(id: string): void {
  generations.set(id, (generations.get(id) ?? 0) + 1);
}

function fresh(entry: CachedCustomer | undefined): entry is CachedCustomer {
  return Boolean(entry && Date.now() - entry.fetchedAt < CUSTOMER_DISPLAY_TTL_MS);
}

/** Store a customer document this tab just read from the server. */
export function rememberCustomerDoc(id: string, exists: boolean, data: Record<string, unknown> | undefined): void {
  if (!id) return;
  cache.set(id, {
    exists,
    data: exists && data ? data : {},
    fetchedAt: Date.now(),
  });
}

export function rememberCustomerSnap(snap: DocumentSnapshot): void {
  rememberCustomerDoc(snap.id, snap.exists(), snap.exists() ? (snap.data() as Record<string, unknown>) : undefined);
}

/** Drop one customer so the next display lookup reads Firestore again. */
export function evictCustomerDoc(id: string): void {
  if (!id) return;
  cache.delete(id);
  inflight.delete(id);
  bump(id);
}

/** Drop every cached customer. Call on sign-out. */
export function clearCustomerDocCache(): void {
  cache.clear();
  inflight.clear();
  generations.clear();
  cacheGeneration += 1;
}

/**
 * Customer document for a display label. Serves a hit younger than five minutes.
 * Detail, desk, cart, invoice, search, and the staff listener must not call this.
 */
export async function readCustomerDisplayDoc(id: string): Promise<CustomerDisplayDoc> {
  const hit = cache.get(id);
  if (fresh(hit)) return { exists: hit.exists, data: hit.data };

  const pending = inflight.get(id);
  if (pending) return pending;

  const idGeneration = generations.get(id) ?? 0;
  const started = cacheGeneration;
  const request = (async () => {
    const snap = await getDoc(doc(getFirebaseFirestore(), "customers", id));
    const row: CustomerDisplayDoc = {
      exists: snap.exists(),
      data: snap.exists() ? (snap.data() as Record<string, unknown>) : {},
    };
    if (cacheGeneration === started && (generations.get(id) ?? 0) === idGeneration) {
      rememberCustomerDoc(id, row.exists, row.data);
    }
    return row;
  })();

  inflight.set(id, request);
  try {
    return await request;
  } finally {
    if (inflight.get(id) === request) inflight.delete(id);
  }
}
