import { Icon } from "@/components/Icon";
import { storefrontPageHref } from "@/lib/catalog";
import styles from "./catalog.module.css";

/** Same open control as a cart line. Opens that catalogue page on the website. */
export function CatalogOpenLink({ path, pageSlug, name }: { path: string; pageSlug: string; name: string }) {
  const href = storefrontPageHref(path, pageSlug);
  if (!href) return null;
  return (
    <a
      className={styles.rowOpen}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${name} in a new tab`}
    >
      <Icon name="open" size={16} />
    </a>
  );
}
