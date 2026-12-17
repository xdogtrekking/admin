"use client";

import { StaffShell, UntilReady } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function ProductsPage() {
  return (
    <StaffShell title="Products" back staffOnly>
      <UntilReady>
        <p className={styles.note}>Products are not in this demo yet.</p>
      </UntilReady>
    </StaffShell>
  );
}
