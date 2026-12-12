"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";

export default function StaffNav() {
  const [role, setRole] = useState<string>();

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;

    let active = true;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      void (async () => {
        if (!user) {
          if (active) setRole(undefined);
          return;
        }

        // Read the cached token; if the role claim is missing, force a refresh once so a
        // newly granted claim shows without requiring a full sign-out/in.
        const cached = await user.getIdTokenResult();
        if (!active) return;

        const cachedRole = String(cached.claims.role ?? "customer");
        if (cachedRole === "staff" || cachedRole === "admin") {
          setRole(cachedRole);
          return;
        }

        try {
          const fresh = await user.getIdTokenResult(true);
          if (active) setRole(String(fresh.claims.role ?? "customer"));
        } catch {
          if (active) setRole(cachedRole);
        }
      })();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (role !== "staff" && role !== "admin") return null;
  return (
    <a
      href="/admin"
      className="rounded-lg bg-coffee-50 px-3 py-2 text-sm font-semibold text-coffee-900 transition hover:bg-coffee-100"
    >
      Staff
    </a>
  );
}