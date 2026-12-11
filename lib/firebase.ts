import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let cached: Auth | null | undefined;

/** Browser-side Firebase Auth, or null if the NEXT_PUBLIC_FIREBASE_* values are missing or invalid (the app then shows a setup hint instead of crashing). */
export function getFirebaseAuth(): Auth | null {
  if (cached !== undefined) return cached;
  try {
    if (!config.apiKey) throw new Error("Missing NEXT_PUBLIC_FIREBASE_API_KEY");
    cached = getAuth(getApps().length ? getApp() : initializeApp(config));
  } catch (e) {
    console.warn("Firebase Auth is not configured:", e);
    cached = null;
  }
  return cached;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
