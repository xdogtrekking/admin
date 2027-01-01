"use client";

import { useEffect, useRef } from "react";
import { withBasePath } from "@/lib/appPath";
import { whatsappHref } from "@/lib/phone";
import styles from "./BookingWhatsApp.module.css";

/** Booking-detail only. Opens WhatsApp to the customer's stored phone with status copy. */
export function BookingWhatsApp({ phone, text }: { phone: string; text: string }) {
  const href = whatsappHref(phone, text);
  const shareRef = useRef<HTMLAnchorElement>(null);
  const shareIcon =
    typeof window === "undefined"
      ? "/icons/whatsapp-fab-icon-outline.png"
      : withBasePath("/icons/whatsapp-fab-icon-outline.png");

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
        <img src={shareIcon} alt="" width={256} height={256} />
      </a>
    </>
  );
}
