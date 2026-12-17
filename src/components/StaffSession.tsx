"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { collection, limit, onSnapshot, query, where } from "firebase/firestore";
import { useAuth } from "@/components/AuthProvider";
import { getFirebaseFirestore } from "@/lib/firebase";
import { signOutUser } from "@/lib/phoneAuth";
import { SIGN_OUT_REASON_KEY, sessionEndReason, type SignOutReason } from "@/lib/staffAccess";

export type StaffProfile = {
  name: string | null;
  phone: string | null;
};

type StaffWatch = {
  /** First snapshot has settled, or nobody is signed in. */
  watchReady: boolean;
  profile: StaffProfile;
};

const emptyProfile: StaffProfile = { name: null, phone: null };

function textOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

const StaffWatchContext = createContext<StaffWatch>({ watchReady: false, profile: emptyProfile });

export function useStaffWatch(): StaffWatch {
  return useContext(StaffWatchContext);
}

/**
 * Listens to the signed-in customer's document. `enabled: false`, or the
 * document disappearing after it was seen, signs that phone out.
 */
export function StaffSessionProvider({ children }: { children: ReactNode }) {
  const { ready, user } = useAuth();
  const [watchReady, setWatchReady] = useState(false);
  const [profile, setProfile] = useState<StaffProfile>(emptyProfile);
  const ending = useRef(false);
  const hadCustomer = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      hadCustomer.current = false;
      ending.current = false;
      setProfile(emptyProfile);
      setWatchReady(true);
      return;
    }

    hadCustomer.current = false;
    ending.current = false;
    setProfile(emptyProfile);
    setWatchReady(false);

    const customers = query(
      collection(getFirebaseFirestore(), "customers"),
      where("authUid", "==", user.uid),
      limit(1),
    );

    async function endSession(reason: SignOutReason) {
      if (ending.current) return;
      ending.current = true;
      try {
        sessionStorage.setItem(SIGN_OUT_REASON_KEY, reason);
        await signOutUser();
      } catch {
        ending.current = false;
        sessionStorage.removeItem(SIGN_OUT_REASON_KEY);
        setWatchReady(true);
      }
    }

    const unsub = onSnapshot(
      customers,
      (snap) => {
        const row = snap.docs[0]?.data() as
          | { enabled?: unknown; billingName?: unknown; phone?: unknown }
          | undefined;
        setProfile({
          name: textOrNull(row?.billingName),
          phone: textOrNull(row?.phone),
        });
        const reason = sessionEndReason(hadCustomer.current, snap.empty, row?.enabled === false);
        if (!snap.empty) hadCustomer.current = true;
        if (reason) {
          void endSession(reason);
          return;
        }
        setWatchReady(true);
      },
      () => {
        setWatchReady(true);
      },
    );

    return () => unsub();
  }, [ready, user]);

  return (
    <StaffWatchContext.Provider value={{ watchReady, profile }}>{children}</StaffWatchContext.Provider>
  );
}
