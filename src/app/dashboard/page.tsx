"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CustomerRecords } from "@/components/CustomerRecords";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/components/AuthProvider";
import { signOutUser } from "@/lib/phoneAuth";
import styles from "./page.module.css";

/**
 * Customers created by the walk-in form. Reads require the admin custom claim
 * `request.auth.token.role` of ops, editor, or admin in docs `firebase/firestore.rules`.
 */

export default function DashboardPage() {
  const router = useRouter();
  const { ready, user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace("/");
    }
  }, [ready, user, router]);

  async function onSignOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      await signOutUser();
      router.replace("/");
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not sign out.");
      setSigningOut(false);
    }
  }

  if (!ready || !user) {
    return (
      <div className={styles.page}>
        <SiteHeader />
        <p className={styles.loading}>Loading…</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <SiteHeader
        phoneLabel={user.phoneNumber}
        onSignOut={() => {
          void onSignOut();
        }}
        signingOut={signingOut}
      />
      <main className={styles.main}>
        <section className={styles.panel}>
          <h1 className={styles.title}>Customers</h1>
          <p className={styles.note}>Signed in as {user.phoneNumber ?? "unknown number"}.</p>
          <CustomerRecords />
          {signOutError ? (
            <p className={styles.error} role="alert">
              {signOutError}
            </p>
          ) : null}
        </section>
      </main>
    </div>
  );
}
