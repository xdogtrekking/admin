"use client";

import Link from "next/link";
import { StaffShell } from "@/components/StaffShell";
import { MODULES } from "@/config/modules";
import styles from "./page.module.css";

export default function DashboardPage() {
  return (
    <StaffShell title="Modules">
      <ul className={styles.modules}>
        {MODULES.map((module) => (
          <li key={module.id}>
            <Link href={module.path}>
              <span className={styles.moduleName}>{module.name}</span>
              <span className={styles.moduleDescription}>{module.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </StaffShell>
  );
}
