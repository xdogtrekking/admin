"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/components/AuthProvider";
import { signOutUser } from "@/lib/phoneAuth";
import styles from "./page.module.css";

/**
 * Placeholder dashboard behind Firebase Auth.
 *
 * TODO: Real admin access must be gated by a custom claim
 * `request.auth.token.admin == true`, matching the commented placeholder in
 * docs `firebase/firestore.rules`. Do not enable that claim or change the rules
 * from this scaffold — phone sign-in alone is not admin authorization.
 */

export default function DashboardPage() {
  const router = useRouter();
  const { ready, configured, user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!configured || !user) {
      router.replace("/");
    }
  }, [ready, configured, user, router]);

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

  if (!ready || !configured || !user) {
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
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.note}>
            Signed in as {user.phoneNumber ?? "unknown number"}. Ops tools will land here.
          </p>
          <p className={styles.todo} role="note">
            <strong>TODO:</strong> Gate real admin access with custom claim{" "}
            <code>request.auth.token.admin == true</code> (see commented placeholder in docs{" "}
            <code>firebase/firestore.rules</code>). Phone OTP alone must not unlock staff data.
            Do not enable the claim or change rules in this scaffold.
          </p>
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
