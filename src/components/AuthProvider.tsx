"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { persistAuthHint } from "@/lib/authHint";
import { clearCustomerDocCache } from "@/lib/customers/displayCache";
import { getFirebaseAuth } from "@/lib/firebase";

type AuthState = {
  ready: boolean;
  user: User | null;
};

const AuthContext = createContext<AuthState>({
  ready: false,
  user: null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (next) => {
      persistAuthHint(Boolean(next));
      if (!next) clearCustomerDocCache();
      setUser(next);
      setReady(true);
    });
    return () => unsub();
  }, []);

  return <AuthContext.Provider value={{ ready, user }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
