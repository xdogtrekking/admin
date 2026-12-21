import {
  arrayRemove,
  collection,
  getDocs,
  limit,
  query,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";

const pageSize = 200;

/**
 * Soft-delete cascade for a category or collection.
 * Membership lives on products and combos (`categoryIds` / `collectionIds`).
 * Page records that still list this id and remove only that id.
 * Products and combos that do not list the id are left unchanged. They are not deleted.
 */
export async function cascadeRemoveMembership(
  db: Firestore,
  field: "categoryIds" | "collectionIds",
  membershipId: string,
): Promise<number> {
  let removed = 0;
  for (const collectionName of ["products", "combos"] as const) {
    for (;;) {
      const snap = await getDocs(
        query(collection(db, collectionName), where(field, "array-contains", membershipId), limit(pageSize)),
      );
      if (snap.empty) break;
      const batch = writeBatch(db);
      const updatedAt = new Date().toISOString();
      for (const row of snap.docs) {
        batch.update(row.ref, { [field]: arrayRemove(membershipId), updatedAt });
        removed += 1;
      }
      await batch.commit();
      if (snap.size < pageSize) break;
    }
  }
  return removed;
}
