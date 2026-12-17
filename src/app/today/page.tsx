"use client";

import { StaffShell } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function TodayPage() {
  return (
    <StaffShell title="Today" back staffOnly>
      <p className={styles.note}>Deliveries and pickups for a chosen day are on the dashboard.</p>
    </StaffShell>
  );
}