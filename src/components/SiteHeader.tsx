"use client";

import Link from "next/link";
import styles from "./SiteHeader.module.css";

type SiteHeaderProps = {
  phoneLabel?: string | null;
  onSignOut?: () => void;
  signingOut?: boolean;
};

export function SiteHeader({ phoneLabel, onSignOut, signingOut }: SiteHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          XDog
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
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  );
}
