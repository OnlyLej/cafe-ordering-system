"use client";

import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";

export default function StaffNav() {
  const [role, setRole] = useState<string>();

  useEffect(() => auth.onAuthStateChanged(async user => {
    if (!user) { setRole(undefined); return; }
    // Read the cached token; if the role claim is missing, force a refresh once so a
    // newly granted claim shows without requiring a full sign-out/in.
    const cached = await user.getIdTokenResult();
    const cachedRole = String(cached.claims.role ?? "customer");
    if (cachedRole === "staff" || cachedRole === "admin") { setRole(cachedRole); return; }
    try {
      const fresh = await user.getIdTokenResult(true);
      setRole(String(fresh.claims.role ?? "customer"));
    } catch { setRole(cachedRole); }
  }), []);

  if (role !== "staff" && role !== "admin") return null;
  return <a href="/admin" className="rounded-lg bg-coffee-50 px-3 py-2 text-sm font-semibold text-coffee-900 transition hover:bg-coffee-100">Staff</a>;
}