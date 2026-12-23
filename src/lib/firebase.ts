import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFunctions, type Functions } from "firebase/functions";
import { getDownloadURL, getStorage, ref, type FirebaseStorage } from "firebase/storage";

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

export function getFirebaseStorage(): FirebaseStorage {
  return getStorage(getFirebaseApp());
}

const httpUrl = /^https?:\/\//i;

function storageObjectPath(file: string): string | null {
  const value = file.trim();
  if (!value) return null;
  if (value.startsWith("gs://")) {
    const slash = value.indexOf("/", "gs://".length);
    return slash === -1 ? null : value.slice(slash + 1);
  }
  if (!httpUrl.test(value)) return value.replace(/^\/+/, "");
  try {
    const url = new URL(value);
    const marker = "/o/";
    const index = url.pathname.indexOf(marker);
    if (index === -1) return null;
    return decodeURIComponent(url.pathname.slice(index + marker.length));
  } catch {
    return null;
  }
}

/** ID scans, profile photos, catalogue listing / PDP / OG files, booking evidence and invoices. */
const customerMediaPath = /^customers\/[A-Za-z0-9]+\/(?:id-document|photo)\//;
const catalogMediaPath = /^(?:products|combos)\/[A-Za-z0-9]+\//;
const bookingMediaPath = /^bookings\/[A-Za-z0-9]+\/(?:audits\/[A-Za-z0-9]+\/|invoice\.pdf$)/;

/** Fresh Storage download URL. `file` is a download URL, a gs:// URL, or an object path. */
export async function storageDownloadUrl(file: string): Promise<string> {
  const path = storageObjectPath(file);
  if (path && (customerMediaPath.test(path) || catalogMediaPath.test(path) || bookingMediaPath.test(path))) {
    try {
      return await getDownloadURL(ref(getFirebaseStorage(), path));
    } catch (error) {
      if (httpUrl.test(file)) return file;
      throw error;
    }
  }
  if (httpUrl.test(file)) return file;
  throw new Error("This document is not in Storage.");
}
