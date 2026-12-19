"use client";

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { openCatalogList } from "@/lib/catalog/routes";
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

export function CatalogNav({ tab }: { tab: DeskTab }) {
  return (
    <nav className={styles.tabs} aria-label="Catalogue">
      {tabs.map((item) => (
        <span key={item.id} className={styles.tabSlot}>
          <span className={styles.tabSizer} aria-hidden="true">
            <Icon name="document" size={18} />
            Collections
          </span>
          <Link
            href={catalogTabPaths[item.id]}
            className={styles.tab}
            aria-current={tab === item.id ? "page" : undefined}
            aria-selected={tab === item.id}
            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              openCatalogList(item.id);
            }}
          >
            <Icon name={item.icon} size={18} />
            {item.label}
          </Link>
        </span>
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
