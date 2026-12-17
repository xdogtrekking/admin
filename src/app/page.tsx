"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PhoneLogin } from "@/components/PhoneLogin";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/components/AuthProvider";
import { SIGN_OUT_REASON_KEY, signOutMessage } from "@/lib/staffAccess";
import styles from "./page.module.css";

export default function HomePage() {
  const router = useRouter();
  const { ready, user } = useAuth();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stored = user ? null : sessionStorage.getItem(SIGN_OUT_REASON_KEY);
    const reason = params.get("signedOut") || stored;
    if (!reason) return;
    sessionStorage.removeItem(SIGN_OUT_REASON_KEY);
    setNotice(signOutMessage(reason));
    if (!params.has("signedOut")) return;
    params.delete("signedOut");
    const next = params.toString();
    window.history.replaceState(null, "", next ? `/?${next}` : window.location.pathname);
  }, [user]);

  useEffect(() => {
    if (ready && user) {
      router.replace("/dashboard/");
    }
  }, [ready, user, router]);

  return (
    <div className={styles.page}>
      <SiteHeader />
      <main className={styles.main}>
        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}
        {!ready ? <p className={styles.loading}>Loading…</p> : null}
        {ready && !user ? <PhoneLogin /> : null}
        {ready && user ? <p className={styles.loading}>Opening the dashboard…</p> : null}
      </main>
    </div>
  );
}
