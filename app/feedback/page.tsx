// app/feedback/page.tsx
"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, PageHeader, Spinner } from "@/components/ui";
import { useT } from "@/components/lang";

type Info = { items: string[]; rated: boolean };

export default function FeedbackPage() { return <Suspense fallback={<div className="mx-auto max-w-xl px-4 py-16"><div className="skeleton h-48" /></div>}><Feedback /></Suspense>; }

/** Opened from the link on the receipt. The 8-letter code in the link is what identifies the order. */
function Feedback() {
  const { t } = useT();
  const code = (useSearchParams().get("c") ?? "").trim().toUpperCase();
  const [info, setInfo] = useState<Info | "missing" | "off">();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!code) { setInfo("missing"); return; }
    void fetch(`/api/v1/feedback?c=${encodeURIComponent(code)}`).then(async r => { const b = await r.json(); setInfo(r.ok ? b.data : b.error?.code === "FEEDBACK_OFF" ? "off" : "missing"); }).catch(() => setInfo("missing"));
  }, [code]);

  async function send() {
    if (!rating) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/v1/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, rating, comment: comment || undefined }) });
      const b = await r.json();
      if (r.ok || b.error?.code === "ALREADY_RATED") setDone(true); else setErr(b.error?.message ?? "Could not send");
    } catch { setErr("Network problem. Please try again."); }
    finally { setBusy(false); }
  }

  const shown = hover || rating;
  const word = shown >= 5 ? t("fb.rating5") : shown >= 3 ? t("fb.rating3") : shown >= 1 ? t("fb.rating1") : "";
  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="★" title={<>{t("fb.title1")} <span className="text-grad">{t("fb.title2")}</span></>}>{t("fb.intro")}</PageHeader>
      {!info ? <div className="skeleton mt-8 h-48" /> : info === "missing" || info === "off" ? <div className="mt-8"><Empty icon="receipt" title={t("fb.notFound")} /></div> : info.rated || done ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card mt-8 p-8 text-center"><p className="text-5xl" aria-hidden>🧡</p><p className="mt-3 font-display text-2xl font-bold">{done ? t("fb.thanks") : t("fb.already")}</p>{done && <p className="mt-1 text-coffee-600">{t("fb.thanksBody")}</p>}</motion.div>
      ) : (
        <div className="card mt-8 p-4 sm:p-6">
          <ul className="text-sm text-coffee-600">{info.items.map(i => <li key={i}>{i}</li>)}</ul>
          <div className="mt-5 flex justify-center gap-1.5" role="radiogroup" aria-label={t("fb.rate", { n: shown || 0 })} onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map(n => (
              <motion.button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t("fb.rate", { n })} whileTap={{ scale: 0.8 }} animate={{ scale: n <= shown ? 1.12 : 1 }} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} className={`grid h-14 w-14 place-items-center text-4xl transition-colors ${n <= shown ? "text-amber-400" : "text-coffee-200"}`}>★</motion.button>
            ))}
          </div>
          <p className="mt-1 h-6 text-center text-sm font-bold text-coffee-700" aria-live="polite">{word}</p>
          <AnimatePresence>{rating > 0 && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="overflow-hidden">
              <label className="mt-3 block text-sm font-bold">{t("fb.comment")}<textarea className="input mt-1.5 !h-auto min-h-24" maxLength={300} value={comment} onChange={e => setComment(e.target.value)} /></label>
              {err && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{err}</p>}
              <button type="button" className="btn-ember mt-4 w-full" disabled={busy} onClick={() => void send()}>{busy ? <Spinner className="h-5 w-5" /> : t("fb.send")}</button>
            </motion.div>
          )}</AnimatePresence>
        </div>
      )}
    </main>
  );
}
