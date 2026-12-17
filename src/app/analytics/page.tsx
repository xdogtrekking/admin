"use client";

import { StaffShell, UntilReady } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function AnalyticsPage() {
  return (
    <StaffShell title="Analytics" back staffOnly>
      <UntilReady>
        <p className={styles.note}>Analytics is not in this demo yet.</p>
      </UntilReady>
    </StaffShell>
  );
}
