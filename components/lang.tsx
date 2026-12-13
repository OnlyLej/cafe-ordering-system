// components/lang.tsx
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LANGS, translate, type Key, type Lang } from "@/lib/i18n";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: Key, vars?: Record<string, string | number>) => string };
const LangCtx = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k, v) => translate("en", k, v) });

/** Remembers the visitor's language. First visit: Filipino if the phone is set to Filipino, otherwise English. */
export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("lang");
      const l: Lang = saved === "fil" || saved === "en" ? saved : /^(fil|tl)/i.test(navigator.language) ? "fil" : "en";
      setLangState(l); document.documentElement.lang = l === "fil" ? "fil" : "en";
    } catch { /* keep English */ }
  }, []);
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem("lang", l); } catch { /* ignore */ } document.documentElement.lang = l === "fil" ? "fil" : "en"; }, []);
  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (key, vars) => translate(lang, key, vars) }), [lang, setLang]);
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}
export const useT = () => useContext(LangCtx);

/** A compact EN / FIL switch. */
export function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useT();
  return (
    <div role="group" aria-label={t("lang.label")} className={`flex rounded-full border border-coffee-200 bg-white/70 p-0.5 text-[11px] font-bold ${className}`}>
      {LANGS.map(l => <button key={l.id} type="button" aria-pressed={lang === l.id} aria-label={l.label} onClick={() => setLang(l.id)} className={`min-h-8 rounded-full px-2.5 transition ${lang === l.id ? "bg-coffee-900 text-white" : "text-coffee-700"}`}>{l.short}</button>)}
    </div>
  );
}
