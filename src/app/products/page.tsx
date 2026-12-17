"use client";

import { StaffShell } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function ProductsPage() {
  return (
    <StaffShell title="Products" back staffOnly>
      <p className={styles.note}>Products are not in this demo yet.</p>
    </StaffShell>
  );
}
