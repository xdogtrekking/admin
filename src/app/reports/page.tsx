"use client";

import { StaffShell } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function ReportsPage() {
  return (
    <StaffShell title="Reports" back>
      <p className={styles.note}>Reports are not in this demo yet.</p>
    </StaffShell>
  );
}
