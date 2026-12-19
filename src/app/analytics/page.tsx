"use client";

import { UntilReady } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function AnalyticsPage() {
  return (
    <UntilReady>
      <p className={styles.note}>Analytics is not in this demo yet.</p>
    </UntilReady>
  );
}
