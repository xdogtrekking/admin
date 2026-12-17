"use client";

import { StaffShell } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function RolesPage() {
  return (
    <StaffShell title="Roles" back staffOnly>
      <p className={styles.note}>Roles is not in this demo yet.</p>
    </StaffShell>
  );
}
