"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PhoneLogin } from "@/components/PhoneLogin";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/components/AuthProvider";
import styles from "./page.module.css";

export default function HomePage() {
  const router = useRouter();
  const { ready, configured, user } = useAuth();

  useEffect(() => {
    if (ready && configured && user) {
      router.replace("/dashboard/");
    }
  }, [ready, configured, user, router]);

  return (
    <div className={styles.page}>
      <SiteHeader />
      <main className={styles.main}>
        {!ready ? <p className={styles.loading}>Loading…</p> : null}
        {ready && !configured ? (
          <div className={styles.banner} role="status">
            <strong>Firebase not configured</strong>
            <p>
              Set the <code>NEXT_PUBLIC_FIREBASE_*</code> values in <code>.env.local</code> (see{" "}
              <code>.env.example</code>). Do not hardcode or copy credentials from the website repo.
            </p>
          </div>
        ) : null}
        {ready && configured && !user ? <PhoneLogin /> : null}
        {ready && configured && user ? <p className={styles.loading}>Opening dashboard…</p> : null}
      </main>
    </div>
  );
}
