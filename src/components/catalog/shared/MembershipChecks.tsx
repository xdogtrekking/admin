"use client";

import styles from "./catalog.module.css";

export function MembershipChecks({
  title,
  items,
  selected,
  onToggle,
  emptyHint = "Create taxonomy items first.",
}: {
  title?: string;
  items: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string, on: boolean) => void;
  emptyHint?: string;
}) {
  return (
    <div className={styles.label}>
      {title}
      {items.length === 0 ? <span className={styles.hint}>{emptyHint}</span> : null}
      <div className={styles.checkGrid}>
        {items.map((item) => (
          <label key={item.id} className={styles.check}>
            <input
              type="checkbox"
              checked={selected.includes(item.id)}
              onChange={(event) => onToggle(item.id, event.target.checked)}
            />
            {item.label}
          </label>
        ))}
      </div>
    </div>
  );
}
