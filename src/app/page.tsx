"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PhoneLogin } from "@/components/PhoneLogin";
import loginStyles from "@/components/PhoneLogin.module.css";
import { Shimmer, shimmerClass } from "@/components/Shimmer";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/components/AuthProvider";
import { SIGN_OUT_REASON_KEY, signOutMessage } from "@/lib/staffAccess";
import styles from "./page.module.css";

function SignInHold() {
  return (
    <div className={loginStyles.card} aria-busy="true">
      <div className={loginStyles.form}>
        <h2 className={loginStyles.title}>Sign in</h2>
        <p className={loginStyles.hint}>Staff sign-in with phone OTP.</p>
        <div className={loginStyles.field}>
          <label>Mobile</label>
          <Shimmer className={shimmerClass.field} />
        </div>
        <Shimmer className={shimmerClass.pill} />
      </div>
    </div>
  );
}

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
        {!ready ? <SignInHold /> : null}
        {ready && !user ? <PhoneLogin /> : null}
        {ready && user ? (
          <div className={shimmerClass.stack} aria-busy="true">
            <Shimmer className={shimmerClass.block} />
            <Shimmer className={shimmerClass.block} />
          </div>
        ) : null}
      </main>
    </div>
  );
}
