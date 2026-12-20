"use client";

import { useId } from "react";
import styles from "./catalog.module.css";

export function MembershipChecks({
  title,
  items,
  selected,
  onToggle,
  emptyHint = "Create taxonomy items first.",
  single = false,
}: {
  title?: string;
  items: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string, on: boolean) => void;
  emptyHint?: string;
  /** One choice. Product and combo tags store a single tagId. */
  single?: boolean;
}) {
  const group = useId();
  return (
    <div className={styles.label}>
      {title}
      {items.length === 0 ? <span className={styles.hint}>{emptyHint}</span> : null}
      <div className={styles.checkGrid} role={single ? "radiogroup" : undefined} aria-label={single ? title : undefined}>
        {items.map((item) => (
          <label key={item.id} className={styles.check}>
            <input
              type={single ? "radio" : "checkbox"}
              name={single ? group : undefined}
              checked={selected.includes(item.id)}
              onChange={(event) => onToggle(item.id, event.target.checked)}
              onClick={() => {
                if (single && selected.includes(item.id)) onToggle(item.id, false);
              }}
            />
            {item.label}
          </label>
        ))}
      </div>
    </div>
  );
}
