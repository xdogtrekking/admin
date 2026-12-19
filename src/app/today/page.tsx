"use client";

import { UntilReady } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function TodayPage() {
  return (
    <UntilReady>
      <p className={styles.note}>Deliveries and pickups for a chosen day are on the dashboard.</p>
    </UntilReady>
  );
}
