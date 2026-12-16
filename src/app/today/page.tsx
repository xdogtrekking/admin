"use client";

import { StaffShell } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function TodayPage() {
  return (
    <StaffShell title="Today" back>
      <p className={styles.note}>Today is not in this demo yet.</p>
    </StaffShell>
  );
}