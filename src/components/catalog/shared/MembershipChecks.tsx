"use client";

import styles from "./catalog.module.css";

export function MembershipChecks({
  title,
  items,
  selected,
  onToggle,
}: {
  title: string;
  items: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string, on: boolean) => void;
}) {
  return (
    <div className={styles.label}>
      {title}
      {items.length === 0 ? <span className={styles.hint}>Create taxonomy items first.</span> : null}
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
