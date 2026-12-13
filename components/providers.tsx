// components/providers.tsx
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut as fbSignOut, type User } from "firebase/auth";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { LangProvider } from "./lang";
import { getFirebaseAuth, googleProvider } from "@/lib/firebase";
import type { Role } from "@/lib/types";
import { Icon } from "./icon";

/* ---------------- Toasts ---------------- */
type Toast = { id: number; kind: "ok" | "err" | "info"; text: string };
const ToastCtx = createContext<(text: string, kind?: Toast["kind"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

/* ---------------- Auth ---------------- */
type AuthState = {
  user: User | null; role: Role; loading: boolean; configured: boolean; isStaff: boolean; isAdmin: boolean;
  signIn: () => Promise<void>; signOut: () => Promise<void>;
  /** Asks the user to sign in again, for sensitive actions like deleting an account. */
  reauth: () => Promise<void>;
  /** Calls /api/v1{path}, attaching the Firebase token when signed in. Throws an Error carrying the server's message. */
  call: <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
};
const AuthCtx = createContext<AuthState>({} as AuthState);
export const useAuth = () => useContext(AuthCtx);

export default function Providers({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role>("customer");
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const counter = useRef(0);

  const toast = useCallback((text: string, kind: Toast["kind"] = "ok") => {
    const id = ++counter.current;
    setToasts(t => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200);
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) { setConfigured(false); setLoading(false); return; }
    return onAuthStateChanged(auth, async next => {
      setUser(next);
      if (!next) { setRole("customer"); setLoading(false); return; }
      try {
        let claims = (await next.getIdTokenResult()).claims;
        // A freshly granted role only appears after a token refresh, so try once if we only see "customer".
        if (!claims.role) claims = (await next.getIdTokenResult(true)).claims;
        setRole((claims.role as Role) ?? "customer");
      } catch { setRole("customer"); }
      setLoading(false);
    });
  }, []);

  const signIn = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) { toast("Sign-in is not configured. Check your Firebase .env values.", "err"); return; }
    try { await signInWithPopup(auth, googleProvider); }
    catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      toast(code === "auth/popup-blocked" ? "Your browser blocked the sign-in popup. Allow popups and try again." : "Could not sign in. Please try again.", "err");
    }
  }, [toast]);

  const reauth = useCallback(async () => {
    const current = getFirebaseAuth()?.currentUser;
    if (!current) throw new Error("Please sign in first");
    try { await reauthenticateWithPopup(current, googleProvider); await current.getIdToken(true); }
    catch (e) {
      const code = (e as { code?: string }).code;
      throw new Error(code === "auth/popup-blocked" ? "Your browser blocked the sign-in popup. Allow popups and try again." : "We couldn't confirm it's you. Please try again.");
    }
  }, []);

  const signOut = useCallback(async () => { const auth = getFirebaseAuth(); if (auth) await fbSignOut(auth); }, []);

  const call = useCallback(async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
    const headers: Record<string, string> = { ...(init.body ? { "Content-Type": "application/json" } : {}), ...((init.headers as Record<string, string>) ?? {}) };
    const auth = getFirebaseAuth();
    const token = await auth?.currentUser?.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`/api/v1${path}`, { ...init, headers, cache: "no-store" });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error?.message ?? "Something went wrong");
    return body.data as T;
  }, []);

  // Makes sure the member ID exists, so staff can look it up at the counter even if the customer never opens the rewards page.
  useEffect(() => { if (user) void call("/loyalty/member").catch(() => {}); }, [user, call]);

  const value = useMemo<AuthState>(() => ({ user, role, loading, configured, isStaff: role === "staff" || role === "admin", isAdmin: role === "admin", signIn, signOut, reauth, call }), [user, role, loading, configured, signIn, signOut, reauth, call]);

  return (
    <MotionConfig reducedMotion="user">
    <LangProvider>
    <AuthCtx.Provider value={value}>
      <ToastCtx.Provider value={toast}>
        {children}
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6">
          <AnimatePresence>
            {toasts.map(t => (
              <motion.div key={t.id} layout initial={{ opacity: 0, y: 24, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.95 }} transition={{ type: "spring", stiffness: 420, damping: 30 }}
                className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lift ${t.kind === "err" ? "bg-red-600" : t.kind === "info" ? "bg-coffee-700" : "bg-coffee-900"}`}>
                <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/20"><Icon name={t.kind === "err" ? "alert" : t.kind === "info" ? "info" : "check"} className="h-3.5 w-3.5" strokeWidth={2.6} /></span>
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </ToastCtx.Provider>
    </AuthCtx.Provider>
    </LangProvider>
    </MotionConfig>
  );
}
