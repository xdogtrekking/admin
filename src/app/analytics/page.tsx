"use client";

import { StaffShell } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function AnalyticsPage() {
  return (
    <StaffShell title="Analytics" back staffOnly>
      <p className={styles.note}>Analytics is not in this demo yet.</p>
    </StaffShell>
  );
}
