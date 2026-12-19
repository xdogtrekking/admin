"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { Shimmer } from "@/components/Shimmer";
import { MODULES } from "./modules";
import styles from "./ModuleRail.module.css";

const moduleIcons: Record<string, IconName> = {
  customers: "user",
  orders: "receipt",
  products: "shop",
  analytics: "bar-chart",
  roles: "shield",
};

export function ModuleRail({ pending = false }: { pending?: boolean }) {
  if (pending) {
    return (
      <aside className={styles.rail} aria-label="Modules" aria-busy="true">
        <h2 className={styles.railTitle}>Modules</h2>
        <ul className={styles.modules}>
          {MODULES.map((module) => (
            <li key={module.id}>
              <div className={styles.moduleHold}>
                <Shimmer className={styles.holdIcon} />
                <span className={styles.moduleText}>
                  <Shimmer className={styles.holdName} />
                  <Shimmer className={styles.holdHint} />
                </span>
                <Shimmer className={styles.holdChevron} />
              </div>
            </li>
          ))}
        </ul>
      </aside>
    );
  }

  return (
    <aside className={styles.rail} aria-label="Modules">
      <h2 className={styles.railTitle}>Modules</h2>
      <ul className={styles.modules}>
        {MODULES.map((module) => (
          <li key={module.id}>
            <Link href={module.path}>
              <span className={styles.moduleIcon} aria-hidden>
                <Icon name={moduleIcons[module.id] ?? "document"} size={18} />
              </span>
              <span className={styles.moduleText}>
                <span className={styles.moduleName}>{module.name}</span>
                <span className={styles.moduleDescription}>{module.description}</span>
              </span>
              <span className={styles.chevron} aria-hidden>
                <Icon name="chevron-right" size={16} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
