// app/waitlist/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useToast } from "@/components/providers";
import CaptchaDialog, { CAPTCHA_ON } from "@/components/captcha-dialog";
import { useSettings } from "@/components/use-settings";
import HoursBadge from "@/components/hours-badge";
import { useT } from "@/components/lang";

type Place = { status: "waiting" | "notified" | "seated" | "left"; position: number | null; waiting: number };
const KEY = "waitlist-ticket";

/** Join the queue when the cafe is full. No account needed. The ticket is remembered on this device only. */
export default function WaitlistPage() {
  const toast = useToast();
  const { t } = useT();
  const { settings, loaded } = useSettings();
  const [form, setForm] = useState({ name: "", phone: "", partySize: 2 });
  const [info, setInfo] = useState<{ enabled: boolean; waiting: number }>();
  const [ticket, setTicket] = useState<{ id: string; token: string }>();
  const [place, setPlace] = useState<Place>();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const prev = useRef<string>("");

  useEffect(() => { try { const t = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (t?.id && t?.token) setTicket(t); } catch { /* none saved */ } }, []);
  useEffect(() => { void fetch("/api/v1/waitlist").then(r => r.json()).then(b => setInfo(b.data)).catch(() => {}); }, [ticket]);

  useEffect(() => {
    if (!ticket) return;
    let stop = false;
    const poll = async () => {
      try {
        const r = await fetch(`/api/v1/waitlist?id=${ticket.id}&token=${ticket.token}`, { cache: "no-store" });
        const b = await r.json();
        if (stop) return;
        if (!r.ok) { localStorage.removeItem(KEY); setTicket(undefined); setPlace(undefined); return; }
        setPlace(b.data);
        if (b.data.status === "notified" && prev.current !== "notified") { toast("Your table is ready. Please come to the counter!"); navigator.vibrate?.(300); }
        prev.current = b.data.status;
      } catch { /* try again next time */ }
    };
    void poll();
    const t = setInterval(() => { if (!document.hidden) void poll(); }, 8000);
    return () => { stop = true; clearInterval(t); };
  }, [ticket, toast]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) return setErr(t("wait.errName"));
    if (form.phone.trim().length < 7) return setErr(t("wait.errPhone"));
    setErr("");
    if (CAPTCHA_ON) setAsk(true); else void send("");
  }
  async function send(token: string) {
    setAsk(false); setBusy(true);
    try {
      const res = await fetch("/api/v1/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, turnstileToken: token }) });
      const b = await res.json();
      if (!res.ok) { setErr(b.error?.message ?? "Could not join the list"); return; }
      const t = { id: b.data.id, token: b.data.token }; localStorage.setItem(KEY, JSON.stringify(t)); setTicket(t);
    } catch { setErr("Network problem. Please try again."); }
    finally { setBusy(false); }
  }
  async function leave() {
    if (!ticket) return;
    await fetch(`/api/v1/waitlist?id=${ticket.id}&token=${ticket.token}`, { method: "DELETE" }).catch(() => {});
    localStorage.removeItem(KEY); setTicket(undefined); setPlace(undefined); prev.current = "";
  }

  if (loaded && !settings.features.waitlist) return <main className="mx-auto max-w-3xl px-4 py-16 sm:px-5"><Empty icon="clock" title={t("wait.closed")}>Please ask at the counter, or <Link className="underline" href="/reserve">reserve a table</Link>.</Empty></main>;

  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <CaptchaDialog open={ask} onClose={() => setAsk(false)} onToken={t => void send(t)} title="Join the waitlist" />
      <PageHeader eyebrow={t("wait.eyebrow")} title={<>{t("wait.title1")} <span className="text-grad">{t("wait.title2")}</span></>}>{t("wait.intro")} <HoursBadge className="mt-2 block text-sm font-semibold" /></PageHeader>

      <AnimatePresence mode="wait">
        {ticket && place && place.status !== "left" ? (
          <motion.section key="ticket" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`mt-8 overflow-hidden rounded-[2rem] p-6 text-center text-white sm:p-8 ${place.status === "notified" || place.status === "seated" ? "bg-green-700" : "bg-coffee-900"}`} aria-live="polite">
            {place.status === "seated" ? <><p className="font-display text-3xl font-bold">{t("wait.seated")}</p></>
              : place.status === "notified" ? <><p className="font-display text-3xl font-bold">{t("wait.ready")}</p><p className="mt-2 text-white/80">{t("wait.comeNow")}</p></>
              : <><p className="text-sm font-bold uppercase tracking-widest text-white/70">{t("wait.place")}</p><motion.p key={place.position} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-2 font-display text-[6rem] font-extrabold leading-none tabular-nums">{place.position ?? "–"}</motion.p><p className="mt-3 text-white/80">{t("wait.keepOpen")}</p></>}
            <button type="button" className="mt-6 text-sm font-semibold underline underline-offset-4 opacity-90" onClick={() => void leave()}>{place.status === "seated" ? t("wait.done") : t("wait.leave")}</button>
          </motion.section>
        ) : (
          <motion.form key="form" onSubmit={submit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="card mt-8 space-y-4 p-4 sm:p-6" noValidate>
            {info && <p className="rounded-2xl bg-coffee-50 px-4 py-3 text-sm font-semibold text-coffee-700">{info.waiting === 0 ? t("wait.none") : info.waiting === 1 ? t("wait.ahead1") : t("wait.aheadN", { n: info.waiting })}</p>}
            {info && !info.enabled && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">We're closed right now, so the waitlist is closed too.</p>}
            <label className="block text-sm font-bold">{t("wait.name")}<input className="input mt-1.5" autoComplete="name" maxLength={60} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
            <label className="block text-sm font-bold">{t("wait.phone")}<input className="input mt-1.5" type="tel" autoComplete="tel" inputMode="tel" maxLength={30} value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></label>
            <div><p className="text-sm font-bold">{t("wait.guests")}</p><div className="mt-1.5 flex items-center gap-3"><button type="button" aria-label="Fewer guests" className="grid h-12 w-12 place-items-center rounded-full border border-coffee-200 text-xl active:scale-90" onClick={() => setForm(f => ({ ...f, partySize: Math.max(1, f.partySize - 1) }))}>−</button><span className="w-10 text-center font-display text-3xl font-bold tabular-nums" aria-live="polite">{form.partySize}</span><button type="button" aria-label="More guests" className="grid h-12 w-12 place-items-center rounded-full border border-coffee-200 text-xl active:scale-90" onClick={() => setForm(f => ({ ...f, partySize: Math.min(settings.maxPartySize, f.partySize + 1) }))}>+</button></div></div>
            {err && <p role="alert" className="text-sm font-semibold text-red-600">{err}</p>}
            <button type="submit" className="btn-ember w-full" disabled={busy || (info ? !info.enabled : false)}>{busy ? <Spinner className="h-5 w-5" /> : <><Icon name="clock" className="h-5 w-5" /> {t("wait.join")}</>}</button>
            <p className="text-center text-xs text-coffee-600">{t("wait.privacy")}</p>
          </motion.form>
        )}
      </AnimatePresence>
    </main>
  );
}
