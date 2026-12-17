"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { httpsCallable } from "firebase/functions";
import { Icon } from "@/components/Icon";
import { ShimmerBlock } from "@/components/Shimmer";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/components/AuthProvider";
import { useStaffWatch } from "@/components/StaffSession";
import { getFirebaseFunctions } from "@/lib/firebase";
import { signOutUser } from "@/lib/phoneAuth";
import { isPortalRole, isStaffRole, SIGN_OUT_REASON_KEY } from "@/lib/staffAccess";
import styles from "./StaffShell.module.css";

type Access = "loading" | "ready" | "denied" | "error";
type Gate = "pending" | "ready" | "denied" | "error";

const StaffGateContext = createContext<Gate>("pending");

export function useStaffGate(): Gate {
  return useContext(StaffGateContext);
}

/** Page chrome stays mounted. The slot shimmers until this phone is allowed in. */
export function UntilReady({ children }: { children: ReactNode }) {
  const gate = useStaffGate();
  if (gate === "pending") return <ShimmerBlock />;
  return children;
}

export function StaffShell({
  title,
  back = false,
  backLabel = "Customers",
  onBack,
  staffOnly = false,
  children,
}: {
  title: string;
  back?: boolean;
  backLabel?: string;
  onBack?: () => void;
  staffOnly?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const { ready, user } = useAuth();
  const { watchReady, profile } = useStaffWatch();
  const [access, setAccess] = useState<Access>("loading");
  const [message, setMessage] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    if (!ready || user) return;
    const reason = sessionStorage.getItem(SIGN_OUT_REASON_KEY);
    router.replace(reason ? `/?signedOut=${encodeURIComponent(reason)}` : "/");
  }, [ready, user, router]);

  useEffect(() => {
    if (!user) return;
    const current = user;
    let cancelled = false;
    setAccess("loading");

    async function confirmRole() {
      try {
        const sync = httpsCallable(getFirebaseFunctions(), "syncRoleClaim");
        await sync();
        const token = await current.getIdTokenResult(true);
        if (cancelled) return;
        const role = token.claims.role;
        if (!isPortalRole(role)) {
          setAccess("denied");
          setMessage(
            "This phone has the user role. ops, editor, admin, and rider can open this portal. Admin is set on the customer record, then this phone signs in again.",
          );
          return;
        }
        if (staffOnly && !isStaffRole(role)) {
          setAccess("denied");
          setMessage("Riders use the dashboard for deliveries and returns.");
          return;
        }
        setAccess("ready");
      } catch {
        if (cancelled) return;
        setAccess("error");
        setMessage("Could not confirm this phone's role.");
      }
    }

    void confirmRole();
    return () => {
      cancelled = true;
    };
  }, [user, staffOnly]);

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

  const gate: Gate = !ready || !user || !watchReady || access === "loading" ? "pending" : access;

  return (
    <StaffGateContext.Provider value={gate}>
    <div className={styles.page}>
      <SiteHeader
        homeHref={user ? "/dashboard/" : "/"}
        accountName={profile.name}
        phoneLabel={profile.phone || user?.phoneNumber}
        onSignOut={
          user
            ? () => {
                void onSignOut();
              }
            : undefined
        }
        signingOut={signingOut}
      />
      <main className={styles.main}>
        <section className={styles.panel}>
          <div className={styles.heading}>
            {onBack ? (
              <button type="button" className={styles.back} aria-label={`Back to ${backLabel}`} onClick={onBack}>
                <Icon name="chevron-left" size={16} />
              </button>
            ) : back ? (
              <Link href="/dashboard/" className={styles.back} aria-label="Back to Dashboard">
                <Icon name="chevron-left" size={16} />
              </Link>
            ) : null}
            <h1 className={styles.title}>{title}</h1>
          </div>
          {gate === "denied" || gate === "error" ? (
            <p className={gate === "error" ? styles.error : styles.note} role={gate === "error" ? "alert" : "status"}>
              {message}
            </p>
          ) : (
            children
          )}
          {signOutError ? (
            <p className={styles.error} role="alert">
              {signOutError}
            </p>
          ) : null}
        </section>
      </main>
    </div>
    </StaffGateContext.Provider>
  );
}
