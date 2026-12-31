"use client";

import { useEffect, useRef } from "react";
import { whatsappHref } from "@/lib/phone";
import styles from "./BookingWhatsApp.module.css";

/** Docs icons/whatsapp.svg at the admin icons pin. Stroke uses currentColor. */
function WhatsAppGlyph() {
  return (
    <svg
      width={32}
      height={32}
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14 4.5a9.5 9.5 0 0 0-8.2 14.3L4.5 23.5l4.9-1.2A9.5 9.5 0 1 0 14 4.5Z" />
      <path d="M11 10.2c.3-.5.7-.5 1 0l.8 1.6c.2.4.1.8-.2 1.1l-.5.5a5.8 5.8 0 0 0 2.5 2.5l.5-.5c.3-.3.7-.4 1.1-.2l1.6.8c.5.3.5.7 0 1-.8.8-2.1 1-3.4.4a9.5 9.5 0 0 1-4.8-4.8c-.6-1.3-.4-2.6.4-3.4Z" />
    </svg>
  );
}

/** Booking-detail only. Opens WhatsApp to the customer's stored phone. */
export function BookingWhatsApp({ phone }: { phone: string }) {
  const href = whatsappHref(phone);
  const shareRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!href) return;
    const node = shareRef.current;
    const viewport = window.visualViewport;
    if (!node || !viewport) return;
    const share = node;
    const view = viewport;

    function place() {
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop);
      share.style.setProperty("--share-covered", `${covered}px`);
    }

    place();
    viewport.addEventListener("resize", place);
    viewport.addEventListener("scroll", place);
    window.addEventListener("resize", place);
    return () => {
      viewport.removeEventListener("resize", place);
      viewport.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [href]);

  if (!href) return null;

  return (
    <>
      <span className={styles.clearance} aria-hidden="true" />
      <a
        ref={shareRef}
        className={styles.share}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp customer"
      >
        <WhatsAppGlyph />
      </a>
    </>
  );
}
