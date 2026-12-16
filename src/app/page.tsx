"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PhoneLogin } from "@/components/PhoneLogin";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/components/AuthProvider";
import styles from "./page.module.css";

export default function HomePage() {
  const router = useRouter();
  const { ready, user } = useAuth();

  useEffect(() => {
    if (ready && user) {
      router.replace("/dashboard/");
    }
  }, [ready, user, router]);

  return (
    <div className={styles.page}>
      <SiteHeader />
      <main className={styles.main}>
        {!ready ? <p className={styles.loading}>Loading…</p> : null}
        {ready && !user ? <PhoneLogin /> : null}
        {ready && user ? <p className={styles.loading}>Opening dashboard…</p> : null}
      </main>
    </div>
  );
}
