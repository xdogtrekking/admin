"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { StaffShell } from "@/components/StaffShell";
import { MODULES } from "@/config/modules";
import styles from "./page.module.css";

const moduleIcons: Record<string, IconName> = {
  customers: "user",
  orders: "receipt",
  reports: "document",
  today: "calendar",
};

export default function DashboardPage() {
  return (
    <StaffShell title="Modules">
      <ul className={styles.modules}>
        {MODULES.map((module) => (
          <li key={module.id}>
            <Link href={module.path}>
              <span className={styles.moduleIcon} aria-hidden>
                <Icon name={moduleIcons[module.id] ?? "document"} size={20} />
              </span>
              <span className={styles.moduleText}>
                <span className={styles.moduleName}>{module.name}</span>
                <span className={styles.moduleDescription}>{module.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </StaffShell>
  );
}
