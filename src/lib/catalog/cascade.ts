import {
  arrayRemove,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  writeBatch,
  where,
  type Firestore,
} from "firebase/firestore";

const pageSize = 200;

/**
 * Category / collection delete cascade (products-firestore.md approach A):
 * page `array-contains` then batch `arrayRemove`. Products are not deleted.
 */
export async function cascadeRemoveMembership(
  db: Firestore,
  field: "categoryIds" | "collectionIds",
  membershipId: string,
): Promise<number> {
  let removed = 0;
  for (;;) {
    const snap = await getDocs(
      query(collection(db, "products"), where(field, "array-contains", membershipId), limit(pageSize)),
    );
    if (snap.empty) break;
    const batch = writeBatch(db);
    for (const row of snap.docs) {
      batch.update(row.ref, { [field]: arrayRemove(membershipId) });
      removed += 1;
    }
    await batch.commit();
    if (snap.size < pageSize) break;
  }
  return removed;
}

export async function deleteCategoryWithCascade(db: Firestore, categoryId: string): Promise<number> {
  const removed = await cascadeRemoveMembership(db, "categoryIds", categoryId);
  await deleteDoc(doc(db, "categories", categoryId));
  return removed;
}

export async function deleteCollectionWithCascade(db: Firestore, collectionId: string): Promise<number> {
  const removed = await cascadeRemoveMembership(db, "collectionIds", collectionId);
  await deleteDoc(doc(db, "collections", collectionId));
  return removed;
}
