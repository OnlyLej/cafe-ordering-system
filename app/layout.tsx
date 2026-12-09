import type { Metadata } from "next";
import "./globals.css";
import AuthButton from "@/components/auth-button";
export const metadata: Metadata = { title: "The Daily Grind", description: "Coffee, pastries, and easy cafe ordering." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><header className="border-b bg-white"><nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4"><a href="/" className="text-xl font-bold">☕ The Daily Grind</a><div className="flex items-center gap-4 text-sm"><a href="/menu">Menu</a><a href="/reserve">Reserve</a><a href="/profile">Profile</a><a href="/pos">POS</a><a href="/admin/menu">Admin</a><AuthButton /></div></nav></header>{children}<footer className="mt-16 border-t bg-white"><div className="mx-auto max-w-6xl px-4 py-8 text-sm text-coffee-700">© 2026 The Daily Grind · Open daily 7:00–20:00 · Manila</div></footer></body></html> }
