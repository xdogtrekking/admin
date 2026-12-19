"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { Shimmer } from "@/components/Shimmer";
import styles from "./CatalogNav.module.css";

export type DeskTab = "products" | "categories" | "tags" | "combos" | "collections";

const tabs: { id: DeskTab; label: string; icon: IconName }[] = [
  { id: "products", label: "Products", icon: "shop" },
  { id: "categories", label: "Categories", icon: "grid" },
  { id: "tags", label: "Tags", icon: "tag" },
  { id: "combos", label: "Combos", icon: "package" },
  { id: "collections", label: "Collections", icon: "document" },
];

export function CatalogNav({
  tab,
  pending,
  onTab,
}: {
  tab: DeskTab;
  pending: boolean;
  onTab: (tab: DeskTab) => void;
}) {
  if (pending) {
    return (
      <div className={styles.tabs}>
        <Shimmer width="100%" />
      </div>
    );
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label="Catalogue">
      {tabs.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          className={styles.tab}
          aria-selected={tab === item.id}
          onClick={() => onTab(item.id)}
        >
          <Icon name={item.icon} size={18} />
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function CatalogNavShell({ children, pending }: { children: ReactNode; pending?: boolean }) {
  return (
    <div className={styles.shell} aria-busy={pending ? "true" : undefined}>
      {children}
    </div>
  );
}

export function CatalogNavMain({ children }: { children: ReactNode }) {
  return <div className={styles.main}>{children}</div>;
}
