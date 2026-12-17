"use client";

import { useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import Link from "next/link";
import { displayPhone, nationalNumber } from "@/lib/phone";
import { Icon } from "./Icon";
import styles from "./SiteHeader.module.css";

type SiteHeaderProps = {
  homeHref?: string;
  accountName?: string | null;
  phoneLabel?: string | null;
  onSignOut?: () => void;
  signingOut?: boolean;
};

function formatAccountPhone(value: string): string {
  const national = nationalNumber(value);
  if (national.length === 10) return displayPhone(national);
  return value;
}

export function SiteHeader({
  homeHref = "/",
  accountName,
  phoneLabel,
  onSignOut,
  signingOut,
}: SiteHeaderProps) {
  const menuId = useId();
  const accountRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const name = accountName?.trim() || "";
  const phone = phoneLabel?.trim() ? formatAccountPhone(phoneLabel.trim()) : "";

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node) || !accountRef.current?.contains(target)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function pointerLeft(event: MouseEvent<HTMLDivElement>) {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    if (event.currentTarget.contains(document.activeElement)) return;
    setOpen(false);
  }

  function focusLeft(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setOpen(false);
  }

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href={homeHref} className={styles.brand}>
          XD Admins
        </Link>
        {onSignOut ? (
          <div
            ref={accountRef}
            className={styles.account}
            data-open={open ? "true" : "false"}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={pointerLeft}
            onFocus={() => setOpen(true)}
            onBlur={focusLeft}
          >
            <button
              type="button"
              className={styles.profile}
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={name ? `${name}, account` : "Account"}
              onClick={() => setOpen(true)}
            >
              <Icon name="user" size={16} />
            </button>
            <div
              id={menuId}
              className={styles.menu}
              role="group"
              aria-label="Account"
              hidden={open ? undefined : true}
            >
              <div className={styles.card}>
                {name ? <p className={styles.name}>{name}</p> : null}
                {phone ? <p className={styles.phone}>{phone}</p> : null}
                <button
                  type="button"
                  className={styles.signOut}
                  disabled={signingOut}
                  onClick={onSignOut}
                >
                  <Icon name="log-out" size={16} />
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}
