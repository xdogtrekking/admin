"use client";

import { useId } from "react";
import styles from "./catalog.module.css";

/** Same on/off switch as the customer Enabled control. Off hides deleted rows. */
export function ShowDeletedToggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const labelId = useId();
  return (
    <div className={styles.filter}>
      <span id={labelId}>Show deleted</span>
      <button
        type="button"
        role="switch"
        className={styles.switch}
        aria-checked={value}
        aria-labelledby={labelId}
        onClick={() => onChange(!value)}
      >
        <span className={styles.switchKnob} />
      </button>
    </div>
  );
}
