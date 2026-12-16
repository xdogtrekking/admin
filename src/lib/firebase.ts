import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFunctions, type Functions } from "firebase/functions";

/**
 * Client-only Firebase singleton for the **admin** web app
 * (Firebase console → xdogtrekking-799a1 → admin web app).
 * Public client config is inlined here — not read from NEXT_PUBLIC_FIREBASE_*.
 * Do not use the website app’s appId / measurementId.
 *
 * Firestore / Storage rules live in xdogtrekking/docs → firebase/ (source of truth).
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDegHvgh_wytcml6CGSATWcQGdS1-OdzJE",
  authDomain: "xdogtrekking-799a1.firebaseapp.com",
  projectId: "xdogtrekking-799a1",
  storageBucket: "xdogtrekking-799a1.firebasestorage.app",
  messagingSenderId: "371873303948",
  appId: "1:371873303948:web:42787e8bca21e6bcb1daa9",
  measurementId: "G-EFDGX0SJEG",
} as const satisfies FirebaseOptions;

function assertBrowser(): void {
  if (typeof window === "undefined") {
    throw new Error("Firebase client APIs are browser-only (static export / GitHub Pages).");
  }
}

export function getFirebaseApp(): FirebaseApp {
  assertBrowser();
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

export function getFirebaseFirestore(): Firestore {
  return getFirestore(getFirebaseApp());
}

/** syncRoleClaim is deployed in asia-south1. */
export function getFirebaseFunctions(): Functions {
  return getFunctions(getFirebaseApp(), "asia-south1");
}
