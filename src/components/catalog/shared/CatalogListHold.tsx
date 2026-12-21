import { Shimmer, shimmerClass } from "@/components/Shimmer";
import styles from "./catalog.module.css";

/** Same stand-in as the customer and roles lists. Six is UNVERIFIED in docs style.md. */
const shimmerRows = 6;

export type CatalogListKind = "products" | "categories" | "tags" | "combos" | "collections";

const heads: Record<CatalogListKind, readonly string[]> = {
  products: ["Image", "Name", "Page slug", "Status", "Actions"],
  categories: ["Icon", "Name", "Path", "Status", "Actions"],
  tags: ["Name", "Path", "Colours", "Status", "Actions"],
  combos: ["Image", "Name", "Path", "Status", "Actions"],
  collections: ["Name", "Path", "Status", "Actions"],
};

function tableClass(kind: CatalogListKind): string {
  if (kind === "categories") return `${styles.table} ${styles.compactTable} ${styles.categoryTable}`;
  if (kind === "products" || kind === "combos") return `${styles.table} ${styles.compactTable} ${styles.productTable}`;
  if (kind === "tags") return `${styles.table} ${styles.compactTable} ${styles.taxonomyTable}`;
  return `${styles.table} ${styles.compactTable}`;
}

function HoldCells({ kind }: { kind: CatalogListKind }) {
  const hasThumb = kind === "products" || kind === "combos";
  return (
    <>
      {kind === "categories" ? <Shimmer className={shimmerClass.photo} /> : null}
      {hasThumb ? <Shimmer className={styles.productThumbHold} /> : null}
      {hasThumb ? (
        <span>
          <Shimmer width="72%" />
        </span>
      ) : (
        <Shimmer width="72%" />
      )}
      <Shimmer width="64%" />
      {kind === "tags" ? <Shimmer className={styles.holdChip} /> : null}
      <Shimmer width="56%" />
      <div className={styles.rowActions}>
        <Shimmer className={styles.holdAction} />
        <Shimmer className={styles.holdActionWide} />
        <Shimmer className={styles.holdOpen} />
      </div>
    </>
  );
}

/** Column header stays. Each cell shimmers in the loaded row until the query returns. */
export function CatalogListHold({ kind }: { kind: CatalogListKind }) {
  return (
    <div className={tableClass(kind)} aria-busy="true">
      <div className={styles.head}>
        {heads[kind].map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul className={styles.rows}>
        {Array.from({ length: shimmerRows }, (_, index) => (
          <li key={index}>
            <div className={styles.row}>
              <HoldCells kind={kind} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
