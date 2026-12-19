import { Shimmer, shimmerClass } from "@/components/Shimmer";
import styles from "./catalog.module.css";

/** Form title stays. Field values shimmer until the record is ready. */
export function CatalogFormHold({ title }: { title: string }) {
  return (
    <div className={styles.form} aria-busy="true">
      <h2 className={styles.formTitle}>{title}</h2>
      <div className={shimmerClass.stack}>
        <Shimmer width="42%" />
        <Shimmer width="68%" />
        <Shimmer width="54%" />
        <Shimmer width="36%" />
      </div>
    </div>
  );
}
