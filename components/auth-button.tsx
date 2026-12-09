"use client";
import { signInWithPopup, signOut } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import { useEffect, useState } from "react";
export default function AuthButton() { const [user, setUser] = useState(auth.currentUser); useEffect(() => auth.onAuthStateChanged(setUser), []); if (user) return <button className="text-sm underline" onClick={() => signOut(auth)}>Sign out</button>; return <button className="rounded-lg bg-coffee-700 px-3 py-2 text-sm font-semibold text-white" onClick={() => signInWithPopup(auth, googleProvider)}>Sign in with Google</button>; }
