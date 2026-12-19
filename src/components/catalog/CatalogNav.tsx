"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { Shimmer } from "@/components/Shimmer";
import styles from "./CatalogNav.module.css";

export type DeskTab = "products" | "categories" | "tags" | "combos" | "collections";

/** Same trailing-slash paths as the storefront account tabs: /profile/, /cart/, /orders/. */
export const catalogTabPaths: Record<DeskTab, string> = {
  products: "/products/",
  categories: "/categories/",
  tags: "/tags/",
  combos: "/combos/",
  collections: "/collections/",
};

const tabs: { id: DeskTab; label: string; icon: IconName }[] = [
  { id: "products", label: "Products", icon: "shop" },
  { id: "categories", label: "Categories", icon: "grid" },
  { id: "tags", label: "Tags", icon: "tag" },
  { id: "combos", label: "Combos", icon: "package" },
  { id: "collections", label: "Collections", icon: "document" },
];

export function CatalogNav({ tab, pending }: { tab: DeskTab; pending: boolean }) {
  if (pending) {
    return (
      <div className={styles.tabs}>
        <Shimmer width="100%" />
      </div>
    );
  }

  return (
    <nav className={styles.tabs} aria-label="Catalogue">
      {tabs.map((item) => (
        <Link
          key={item.id}
          href={catalogTabPaths[item.id]}
          className={styles.tab}
          aria-current={tab === item.id ? "page" : undefined}
          aria-selected={tab === item.id}
        >
          <Icon name={item.icon} size={18} />
          {item.label}
        </Link>
      ))}
    </nav>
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
