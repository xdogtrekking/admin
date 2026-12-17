"use client";

import Link from "next/link";
import { Icon } from "./Icon";
import styles from "./SiteHeader.module.css";

type SiteHeaderProps = {
  homeHref?: string;
  phoneLabel?: string | null;
  onSignOut?: () => void;
  signingOut?: boolean;
};

export function SiteHeader({ homeHref = "/", phoneLabel, onSignOut, signingOut }: SiteHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href={homeHref} className={styles.brand}>
          XD Admins
        </Link>
        {phoneLabel || onSignOut ? (
          <div className={styles.meta}>
            {phoneLabel ? <span className={styles.phone}>{phoneLabel}</span> : null}
            {onSignOut ? (
              <button
                type="button"
                className={styles.signOut}
                disabled={signingOut}
                onClick={onSignOut}
              >
                <Icon name="log-out" size={16} />
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  );
}
