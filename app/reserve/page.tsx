// app/reserve/page.tsx
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import Turnstile from "@/components/turnstile";
import { Confetti, PageHeader, CountUp } from "@/components/ui";
import { useAuth, useToast } from "@/components/providers";
import { niceTime, peso } from "@/lib/format";
import { manilaMinutesNow, todayManila, toMinutes } from "@/lib/time";
import type { MenuCategory, MenuItem } from "@/lib/types";
import { Icon } from "@/components/icon";

type Form = { date: string; time: string; name: string; phone: string; partySize: number; notes: string };
type Errors = Partial<Record<keyof Form | "captcha", string>>;
const DEFAULT_LEAD = 30;
const SLOTS = Array.from({ length: 26 }, (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const GROUPS: [string, string[]][] = [["Morning", SLOTS.filter(s => s < "12:00")], ["Afternoon", SLOTS.filter(s => s >= "12:00" && s < "17:00")], ["Evening", SLOTS.filter(s => s >= "17:00")]];

function nextDays(n: number) {
  const base = new Date(`${todayManila()}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => { const d = new Date(base.getTime() + i * 86_400_000); return { iso: d.toISOString().slice(0, 10), dow: d.toLocaleDateString("en-PH", { weekday: "short", timeZone: "UTC" }), day: d.getUTCDate(), mon: d.toLocaleDateString("en-PH", { month: "short", timeZone: "UTC" }) }; });
}

export default function ReservePage() {
  const { user, signIn } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuError, setMenuError] = useState("");
  const [form, setForm] = useState<Form>({ date: "", time: "", name: "", phone: "", partySize: 2, notes: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [cart, setCart] = useState<Record<string, number>>({});
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ code: string; date: string; time: string } | null>(null);
  const [fire, setFire] = useState(0);
  const [copied, setCopied] = useState(false);
  const [lead, setLead] = useState(DEFAULT_LEAD);
  const [closed, setClosed] = useState(false);
  const locked = useRef(false);
  const days = useMemo(() => nextDays(14), []);

  useEffect(() => {
    fetch("/api/v1/menu", { cache: "no-store" }).then(async r => {
      const b = await r.json(); if (!r.ok) throw new Error();
      setCategories(b.data.categories ?? []); setItems((b.data.items ?? []).filter((i: MenuItem) => i.available));
    }).catch(() => setMenuError("Menu is unavailable, but you can still reserve a table."));
  }, []);

  useEffect(() => {
    fetch("/api/v1/settings/public").then(r => r.json()).then(b => { if (typeof b.data?.minLeadMinutes === "number") setLead(b.data.minLeadMinutes); setClosed(b.data?.reservationsOpen === false); }).catch(() => {});
  }, []);

  // Prefill the name for signed-in guests (never overwrites what they typed).
  useEffect(() => { if (user?.displayName) setForm(f => f.name ? f : { ...f, name: user.displayName! }); }, [user]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setForm(f => ({ ...f, [k]: v })); setErrors(e => ({ ...e, [k]: undefined })); };
  const slotOff = useCallback((slot: string) => form.date === todayManila() && toMinutes(slot) <= manilaMinutesNow() + lead, [form.date, lead]);

  // If the chosen time becomes unavailable (switching to today), clear it.
  useEffect(() => { if (form.time && slotOff(form.time)) setForm(f => ({ ...f, time: "" })); }, [form.time, slotOff]);

  const grouped = useMemo(() => categories.map(c => ({ ...c, items: items.filter(i => i.categoryId === c.id) })).filter(g => g.items.length), [categories, items]);
  const lines = useMemo(() => Object.entries(cart).flatMap(([id, q]) => { const item = items.find(m => m.id === id); return item ? [{ item, q }] : []; }), [cart, items]);
  const total = lines.reduce((s, l) => s + l.item.price * l.q, 0);
  const count = lines.reduce((s, l) => s + l.q, 0);

  const bump = (id: string, d: number) => setCart(c => { const n = { ...c, [id]: Math.max(0, Math.min(50, (c[id] ?? 0) + d)) }; if (!n[id]) delete n[id]; return n; });

  function validate(): Errors {
    const e: Errors = {};
    if (!form.date) e.date = "Choose a date";
    if (!form.time) e.time = "Choose a time";
    if (form.name.trim().length < 2) e.name = "Enter your name";
    if (form.phone.replace(/\D/g, "").length < 7) e.phone = "Enter a valid phone number";
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !captcha) e.captcha = "Please complete the captcha";
    return e;
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (submitting || locked.current) return;
    const e = validate(); setErrors(e);
    if (Object.keys(e).length) { toast("Please fix the highlighted fields", "err"); document.querySelector("[aria-invalid='true']")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = await user?.getIdToken(); if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch("/api/v1/reservations", { method: "POST", headers, body: JSON.stringify({ ...form, notes: form.notes || undefined, preOrderItems: lines.map(l => ({ itemId: l.item.id, quantity: l.q, options: [] })), turnstileToken: captcha }) });
      const body = await res.json();
      if (!res.ok) { toast(body.error?.message ?? "Could not reserve this table", "err"); setCaptcha(""); setCaptchaKey(k => k + 1); return; }
      locked.current = true;
      setSuccess({ code: body.data.code, date: form.date, time: form.time });
      setFire(f => f + 1);
    } catch { toast("Network problem. Please try again.", "err"); }
    finally { setSubmitting(false); }
  }

  function again() { locked.current = false; setSuccess(null); setCart({}); setForm(f => ({ ...f, date: "", time: "", notes: "" })); setCaptcha(""); setCaptchaKey(k => k + 1); }
  const field = (k: keyof Form) => ({ "aria-invalid": Boolean(errors[k]) || undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined });
  const Err = ({ k }: { k: keyof Errors }) => <AnimatePresence>{errors[k] && <motion.p id={`${k}-err`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-1.5 text-xs font-semibold text-red-600">{errors[k]}</motion.p>}</AnimatePresence>;

  return (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:py-14">
      <Confetti fire={fire} />
      <PageHeader eyebrow="Table booking" title={<>Reserve & <span className="text-grad">pre-order</span></>}>Pick a time, add what you'd like, and pay cash at the counter. Your order starts when you give us your code.</PageHeader>

      {!user && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-coffee-900 px-5 py-4 text-sm text-coffee-100"><span className="flex items-center gap-2"><Icon name="star" className="h-4 w-4 shrink-0 text-ember-400" />Sign in before booking to earn loyalty points on this order and see it in your account.</span><button type="button" className="btn-ember btn-sm" onClick={() => void signIn()}>Sign in</button></motion.div>}

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {closed && <p role="alert" className="mb-6 flex items-start gap-3 rounded-2xl bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-900"><Icon name="alert" className="mt-0.5 h-5 w-5" />Online reservations are paused right now. Please drop by the cafe or call us.</p>}
        <form onSubmit={submit} noValidate className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
          <section className="card p-6">
            <h2 className="flex items-center gap-3 font-display text-xl font-bold"><span className="grid h-8 w-8 place-items-center rounded-full bg-coffee-900 text-sm text-white">1</span>When are you coming?</h2>
            <div className="no-scrollbar -mx-2 mt-5 flex gap-2 overflow-x-auto px-2 pb-2" role="group" aria-label="Date">
              {days.map((d, i) => (
                <button key={d.iso} type="button" aria-pressed={form.date === d.iso} onClick={() => set("date", d.iso)} className="relative flex w-[66px] shrink-0 flex-col items-center rounded-2xl border border-coffee-100 bg-coffee-50/60 py-3 transition hover:border-coffee-300 active:scale-95">
                  {form.date === d.iso && <motion.span layoutId="date-pill" className="absolute inset-0 rounded-2xl bg-coffee-900 shadow-lift" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                  <span className={`relative text-[10px] font-bold uppercase tracking-wider ${form.date === d.iso ? "text-orange-200" : "text-coffee-500"}`}>{i === 0 ? "Today" : d.dow}</span>
                  <span className={`relative font-display text-2xl font-bold ${form.date === d.iso ? "text-white" : ""}`}>{d.day}</span>
                  <span className={`relative text-[10px] font-semibold ${form.date === d.iso ? "text-coffee-200" : "text-coffee-500"}`}>{d.mon}</span>
                </button>
              ))}
            </div>
            <Err k="date" />

            <div className="mt-5">
              <p className="text-sm font-bold">Time <span className="font-normal text-coffee-500">(30 minutes ahead or more)</span></p>
              {!form.date ? <p className="mt-2 rounded-2xl bg-coffee-50 px-4 py-3 text-sm text-coffee-600">Pick a date first to see available times.</p> : GROUPS.map(([label, slots]) => (
                <div key={label} className="mt-3"><p className="text-[11px] font-bold uppercase tracking-[0.2em] text-coffee-400">{label}</p>
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {slots.map(s => { const off = slotOff(s); const on = form.time === s; return (
                      <button key={s} type="button" disabled={off} aria-pressed={on} onClick={() => set("time", s)} className={`relative h-11 rounded-xl border text-sm font-bold tabular-nums transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 ${on ? "border-coffee-900 bg-coffee-900 text-white shadow-soft" : "border-coffee-100 bg-white hover:border-ember-500"}`}>{niceTime(s)}</button>
                    ); })}
                  </div>
                </div>
              ))}
              <Err k="time" />
            </div>

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-coffee-50 p-4">
              <div><p className="text-sm font-bold">Party size</p><p className="text-xs text-coffee-500">Up to 20 guests</p></div>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Fewer guests" onClick={() => set("partySize", Math.max(1, form.partySize - 1))} className="grid h-11 w-11 place-items-center rounded-full border border-coffee-200 bg-white text-xl font-bold transition active:scale-90 hover:border-ember-500">−</button>
                <AnimatePresence mode="popLayout"><motion.span key={form.partySize} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} className="w-8 text-center font-display text-2xl font-bold tabular-nums">{form.partySize}</motion.span></AnimatePresence>
                <button type="button" aria-label="More guests" onClick={() => set("partySize", Math.min(20, form.partySize + 1))} className="grid h-11 w-11 place-items-center rounded-full bg-coffee-900 text-xl font-bold text-white transition active:scale-90 hover:bg-ember-600">+</button>
              </div>
            </div>
          </section>

          <section className="card p-6">
            <h2 className="flex items-center gap-3 font-display text-xl font-bold"><span className="grid h-8 w-8 place-items-center rounded-full bg-coffee-900 text-sm text-white">2</span>Who's it for?</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-bold">Name<input className="input mt-1.5" autoComplete="name" value={form.name} onChange={e => set("name", e.target.value)} placeholder="Juan dela Cruz" {...field("name")} /><Err k="name" /></label>
              <label className="block text-sm font-bold">Phone<input className="input mt-1.5" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="0917 123 4567" {...field("phone")} /><Err k="phone" /></label>
            </div>
            <label className="mt-4 block text-sm font-bold">Notes <span className="font-normal text-coffee-500">(optional)</span><textarea className="input mt-1.5 !h-auto min-h-[84px] py-3" value={form.notes} maxLength={500} onChange={e => set("notes", e.target.value)} placeholder="Window seat, birthday, allergies…" /></label>
          </section>

          <section className="card p-6">
            <div className="flex items-center justify-between"><h2 className="flex items-center gap-3 font-display text-xl font-bold"><span className="grid h-8 w-8 place-items-center rounded-full bg-coffee-900 text-sm text-white">3</span>Pre-order <span className="text-sm font-normal text-coffee-500">optional</span></h2>{count > 0 && <span className="chip bg-ember-500 text-white animate-pop">{count} item{count > 1 ? "s" : ""}</span>}</div>
            {menuError && <p className="mt-3 rounded-xl bg-orange-100 px-3 py-2 text-sm">{menuError}</p>}
            {!menuError && !items.length && <div className="mt-4 grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-24" />)}</div>}
            <div className="mt-4 grid gap-5">
              {grouped.map(g => (
                <div key={g.id}><p className="text-[11px] font-bold uppercase tracking-[0.2em] text-ember-600">{g.name}</p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {g.items.map(item => { const q = cart[item.id] ?? 0; return (
                      <motion.div layout key={item.id} className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${q ? "border-ember-500 bg-orange-50/60" : "border-coffee-100 bg-white"}`}>
                        <div><div className="flex justify-between gap-3"><h3 className="font-sans text-base font-bold">{item.name}</h3><span className="font-bold tabular-nums">{peso(item.price)}</span></div>{item.description && <p className="mt-1 line-clamp-2 text-xs text-coffee-600">{item.description}</p>}</div>
                        <div className="mt-3 flex items-center justify-end">
                          <AnimatePresence mode="wait" initial={false}>
                            {q === 0 ? <motion.button key="add" type="button" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} onClick={() => bump(item.id, 1)} className="btn-primary btn-sm">+ Add</motion.button>
                              : <motion.div key="qty" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} className="flex items-center gap-2">
                                <button type="button" aria-label={`Remove one ${item.name}`} onClick={() => bump(item.id, -1)} className="grid h-9 w-9 place-items-center rounded-full border border-coffee-200 bg-white font-bold active:scale-90">−</button>
                                <span className="w-6 text-center font-bold tabular-nums">{q}</span>
                                <button type="button" aria-label={`Add one ${item.name}`} onClick={() => bump(item.id, 1)} className="grid h-9 w-9 place-items-center rounded-full bg-coffee-900 font-bold text-white active:scale-90">+</button>
                              </motion.div>}
                          </AnimatePresence>
                        </div>
                      </motion.div>
                    ); })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-6">
            <Turnstile onToken={setCaptcha} resetKey={captchaKey} />
            <Err k="captcha" />
            <button type="submit" disabled={submitting} className="btn-ember mt-2 w-full !py-4 text-base">{submitting ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Reserving…</> : "Confirm reservation"}</button>
            <p className="mt-3 text-center text-xs text-coffee-500">Free to book. Cash only, paid at the counter.</p>
          </section>
        </form>

        <aside className="h-fit lg:sticky lg:top-28">
          <div className="card p-6">
            <h2 className="font-display text-xl font-bold">Your reservation</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-coffee-600">Date</dt><dd className="font-bold">{form.date ? days.find(d => d.iso === form.date)?.dow + ", " + days.find(d => d.iso === form.date)?.mon + " " + days.find(d => d.iso === form.date)?.day : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-coffee-600">Time</dt><dd className="font-bold">{form.time ? niceTime(form.time) : "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-coffee-600">Guests</dt><dd className="font-bold">{form.partySize}</dd></div>
            </dl>
            <div className="mt-4 space-y-2 border-t border-coffee-100 pt-4">
              {!lines.length && <p className="text-sm text-coffee-600">No pre-order yet. Add favorites from the menu.</p>}
              <AnimatePresence initial={false}>
                {lines.map(({ item, q }) => <motion.div key={item.id} layout initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16, height: 0 }} className="flex justify-between gap-3 text-sm"><span>{q} × {item.name}</span><span className="tabular-nums text-coffee-700">{peso(item.price * q)}</span></motion.div>)}
              </AnimatePresence>
            </div>
            <div className="mt-4 flex items-baseline justify-between border-t border-coffee-100 pt-4"><span className="font-bold">Total</span><span className="font-display text-3xl font-bold tabular-nums"><CountUp key={total} value={total} prefix="₱" decimals={2} duration={0.5} /></span></div>
            <p className="mt-1 text-xs text-coffee-500">No tax. Pay at the counter.</p>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {success && (
          <motion.div className="fixed inset-0 z-[66] grid place-items-center bg-coffee-950/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Reservation confirmed">
            <motion.div initial={{ scale: 0.7, y: 40, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="w-full max-w-md rounded-[2rem] bg-white p-8 text-center shadow-lift">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: "spring", stiffness: 300 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-100">
                <svg viewBox="0 0 24 24" className="h-10 w-10 text-green-600" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><motion.path d="M5 12l5 5L20 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.4, duration: 0.5 }} /></svg>
              </motion.div>
              <h2 className="mt-5 font-display text-3xl font-bold">You're booked!</h2>
              <p className="mt-2 text-sm text-coffee-700">Tell the counter this code when you arrive.</p>
              <div className="mt-5 rounded-2xl bg-coffee-900 py-5 font-mono text-4xl font-black tracking-[0.3em] text-white">{success.code}</div>
              <p className="mt-3 text-sm font-semibold">{success.date} · {niceTime(success.time)}</p>
              <p className="mt-1 text-xs text-coffee-500">Take a screenshot or save it. {user ? "It's also in your account." : "Sign in next time to keep your codes in your account."}</p>
              <div className="mt-6 grid gap-2">
                <button type="button" className="btn-ember" onClick={async () => { try { await navigator.clipboard.writeText(success.code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { toast("Could not copy. Select the code instead.", "err"); } }}>{copied ? <><Icon name="check" className="h-4 w-4" /> Copied</> : "Copy code"}</button>
                <div className="grid grid-cols-2 gap-2"><button type="button" className="btn-ghost" onClick={again}>Book another</button><Link href={user ? "/profile" : "/menu"} className="btn-ghost">{user ? "My account" : "See menu"}</Link></div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
