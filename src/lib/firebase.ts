import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

/**
 * Client-only Firebase singleton. Every field comes from NEXT_PUBLIC_FIREBASE_*
 * env vars — nothing is hardcoded or copied from the website repo.
 *
 * Firestore / Storage rules live in xdogtrekking/docs → firebase/ (source of truth).
 */

const requiredKeys = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
] as const;

function readEnv(name: (typeof requiredKeys)[number] | "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID"): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

export function isFirebaseConfigured(): boolean {
  return requiredKeys.every((key) => Boolean(readEnv(key)));
}

export function getFirebaseConfig(): FirebaseOptions | null {
  if (!isFirebaseConfigured()) return null;
  const measurementId = readEnv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID");
  return {
    apiKey: readEnv("NEXT_PUBLIC_FIREBASE_API_KEY"),
    authDomain: readEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"),
    projectId: readEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID"),
    storageBucket: readEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"),
    messagingSenderId: readEnv("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID"),
    appId: readEnv("NEXT_PUBLIC_FIREBASE_APP_ID"),
    ...(measurementId ? { measurementId } : {}),
  };
}

function assertBrowser(): void {
  if (typeof window === "undefined") {
    throw new Error("Firebase client APIs are browser-only (static export / GitHub Pages).");
  }
}

export function getFirebaseApp(): FirebaseApp {
  assertBrowser();
  const config = getFirebaseConfig();
  if (!config) {
    throw new Error("Firebase not configured. Set NEXT_PUBLIC_FIREBASE_* in .env.local.");
  }
  return getApps().length > 0 ? getApp() : initializeApp(config);
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}
