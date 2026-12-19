"use client";

import { UntilReady } from "@/components/StaffShell";
import styles from "@/components/StaffShell.module.css";

export default function OrdersPage() {
  return (
    <UntilReady>
      <p className={styles.note}>Bookings are not in this demo yet.</p>
    </UntilReady>
  );
}
