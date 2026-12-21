import { gstDraftFromInput } from "@/lib/catalog";
import styles from "./catalog.module.css";

/** Integer GST percent 0–100. Empty omits GST on the product or combo. */
export function GstPercentField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className={styles.label}>
      GST (%)
      <span className={styles.hint}>Integer 0–100. Leave empty for no GST.</span>
      <input
        className={styles.input}
        inputMode="numeric"
        maxLength={3}
        value={value}
        onChange={(event) => {
          const next = gstDraftFromInput(event.target.value);
          if (next != null) onChange(next);
        }}
      />
    </label>
  );
}
