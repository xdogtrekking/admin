"use client";

import { StaffShell } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function OrdersPage() {
  return (
    <StaffShell title="Orders" back staffOnly>
      <p className={styles.note}>Orders are not in this demo yet.</p>
    </StaffShell>
  );
}
