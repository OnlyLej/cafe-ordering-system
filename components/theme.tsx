// components/theme.tsx
"use client";

import { useEffect, useState } from "react";
import { useT } from "./lang";

/** Runs before the page paints so dark mode never flashes white. Kept as a string for the <head> script. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { t } = useT();
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  function flip() {
    const next = !dark; setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* ignore */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#14100d" : "#3b2015");
  }
  return (
    <button type="button" onClick={flip} aria-label={dark ? t("theme.light") : t("theme.dark")} aria-pressed={dark} className={`grid h-10 w-10 place-items-center rounded-full border border-coffee-200 bg-white/70 text-base transition active:scale-90 ${className}`}>
      <span aria-hidden>{dark ? "☀️" : "🌙"}</span>
    </button>
  );
}
