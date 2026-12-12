// app/pos/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Confetti, CountUp, Empty, Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { niceDate, niceTime, peso } from "@/lib/format";
import { shortId } from "@/lib/orders";
import { computePoints, type Program } from "@/lib/loyalty";
import { formatMemberCode, normalizeMemberCode } from "@/lib/member-code";
import type { MenuCategory, MenuItem, Order, Reservation } from "@/lib/types";

type Paid = { total: number; tendered: number; change: number; points: number };
type MemberInfo = { memberCode: string; name: string; points: number; program: Program };

export default function PosPage() { return <Gate need="staff"><Pos /></Gate>; }

function Pos() {
  const { call } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState<"reservation" | "walkin">("reservation");
  const [code, setCode] = useState("");
  const [reservation, setReservation] = useState<Reservation>();
  const [looking, setLooking] = useState(false);
  const [menu, setMenu] = useState<{ categories: MenuCategory[]; items: MenuItem[] }>({ categories: [], items: [] });
  const [cat, setCat] = useState("all");
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [order, setOrder] = useState<Order>();
  const [starting, setStarting] = useState(false);
  const [tendered, setTendered] = useState("");
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [paid, setPaid] = useState<Paid>();
  const [fire, setFire] = useState(0);
  const [member, setMember] = useState<MemberInfo | null>(null);
  const [memberBusy, setMemberBusy] = useState(false);
  const [cafeName, setCafeName] = useState("The Daily Grind");

  const loadMenu = useCallback(() => fetch("/api/v1/menu", { cache: "no-store" }).then(r => r.json()).then(b => setMenu(b.data)).catch(() => toast("Could not load the menu", "err")), [toast]);
  useEffect(() => { void loadMenu(); }, [loadMenu]);

  useEffect(() => { fetch("/api/v1/settings/public").then(r => r.json()).then(b => b.data?.cafeName && setCafeName(b.data.cafeName)).catch(() => {}); }, []);

  // Look up automatically as soon as the 6th character is typed.
  useEffect(() => {
    if (code.length !== 6) { setReservation(undefined); return; }
    let live = true; setLooking(true);
    call<Reservation>(`/codes/lookup?code=${code}`).then(r => { if (live) setReservation(r); }).catch(e => { if (live) { setReservation(undefined); toast(e.message, "err"); } }).finally(() => live && setLooking(false));
    return () => { live = false; };
  }, [code, call, toast]);

  const bump = (id: string, d: number) => setExtra(c => { const n = { ...c, [id]: Math.max(0, (c[id] ?? 0) + d) }; if (!n[id]) delete n[id]; return n; });
  const extraLines = Object.entries(extra).map(([id, q]) => ({ item: menu.items.find(i => i.id === id)!, q })).filter(l => l.item);
  const extraTotal = extraLines.reduce((s, l) => s + l.item.price * l.q, 0);
  const shownItems = useMemo(() => menu.items.filter(i => cat === "all" || i.categoryId === cat), [menu.items, cat]);

  const total = Number(order?.totals?.total ?? 0);
  const tend = Number(tendered) || 0;
  const change = Math.round((tend - total) * 100) / 100;
  const quick = useMemo(() => [...new Set([Math.ceil(total), 100, 200, 500, 1000].filter(n => n >= total))].sort((a, b) => a - b).slice(0, 5), [total]);

  async function start() {
    if (starting) return; setStarting(true);
    try {
      const items = extraLines.map(l => ({ itemId: l.item.id, quantity: l.q }));
      const memberCode = member && (mode === "walkin" || (reservation && !reservation.uid)) ? member.memberCode : undefined;
      const body = mode === "reservation" ? { reservationId: reservation!.id, items, memberCode } : { walkin: true, items, memberCode };
      const o = await call<Order>("/pos/start", { method: "POST", body: JSON.stringify(body) });
      setOrder(o); setExtra({}); setTendered(""); setPaid(undefined);
      toast(`Order #${shortId(o.id)} sent to the kitchen`);
      void loadMenu();
    } catch (e) { toast(e instanceof Error ? e.message : "Could not start the order", "err"); }
    finally { setStarting(false); }
  }

  async function pay() {
    if (!order || paying || tend < total) return; setPaying(true);
    try { const r = await call<Paid>("/payments/cash", { method: "POST", body: JSON.stringify({ orderId: order.id, tendered: tend }) }); setPaid(r); setFire(f => f + 1); }
    catch (e) { toast(e instanceof Error ? e.message : "Payment failed", "err"); }
    finally { setPaying(false); }
  }

  /** Voids an unpaid order so it leaves the kitchen board and any counted stock goes back. */
  async function voidOrder() {
    if (!order || voiding) return;
    if (!confirm(`Void order #${shortId(order.id)}? It will be removed from the kitchen.`)) return;
    setVoiding(true);
    try { await call(`/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) }); toast("Order voided", "info"); reset(); void loadMenu(); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not void the order", "err"); }
    finally { setVoiding(false); }
  }

  async function toggleSoldOut(item: MenuItem) {
    const available = !item.available;
    setMenu(m => ({ ...m, items: m.items.map(i => i.id === item.id ? { ...i, available } : i) }));
    if (!available) setExtra(c => { const n = { ...c }; delete n[item.id]; return n; });
    try { await call(`/admin/menu/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ available }) }); toast(available ? `${item.name} is back` : `${item.name} marked sold out`, "info"); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not update the item", "err"); void loadMenu(); }
  }

  /** Reads a member ID typed at the counter. Before an order starts it is remembered; on an open order it is linked right away. */
  async function enterMemberCode(raw: string) {
    const code = normalizeMemberCode(raw);
    setMemberInput(code);
    if (code.length !== 6) return;
    setMemberBusy(true);
    try {
      if (order) {
        const r = await call<MemberInfo>(`/orders/${order.id}/member`, { method: "POST", body: JSON.stringify({ memberCode: code }) });
        setMember(r); setOrder(o => o && { ...o, uid: o.uid ?? "member", memberCode: r.memberCode, linkedBy: "member-code" });
        toast(`Points on this order go to ${r.name}`);
      } else setMember(await call<MemberInfo>(`/members/lookup?code=${code}`));
      setMemberInput("");
    } catch (e) { toast(e instanceof Error ? e.message : "Could not find that member", "err"); }
    finally { setMemberBusy(false); }
  }
  async function removeMember() {
    if (!order) { setMember(null); return; }
    setMemberBusy(true);
    try { await call(`/orders/${order.id}/member`, { method: "POST", body: JSON.stringify({ memberCode: null }) }); setMember(null); setOrder(o => o && { ...o, uid: undefined, memberCode: undefined, linkedBy: undefined }); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not remove the member", "err"); }
    finally { setMemberBusy(false); }
  }

  function reset() { setMember(null); setMemberInput(""); setOrder(undefined); setPaid(undefined); setReservation(undefined); setCode(""); setExtra({}); setTendered(""); }
  const [memberInput, setMemberInput] = useState("");
  const memberBox = (
    <div className="mt-5">
      <label htmlFor="member-id" className="block text-sm font-bold">Loyalty member ID <span className="font-normal text-coffee-500">(optional)</span></label>
      {member ? (
        <div className="mt-1.5 flex items-center gap-3 rounded-2xl bg-green-50 px-4 py-3">
          <Icon name="star" className="h-5 w-5 shrink-0 text-green-700" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-green-900">{member.name} · {formatMemberCode(member.memberCode)}</p><p className="text-xs text-green-800">{member.points} pts{order && total > 0 ? ` · earns ${computePoints(total, member.program)} on this order` : ""}</p></div>
          <button type="button" disabled={memberBusy} className="min-h-10 rounded-lg px-3 text-xs font-bold text-green-900 underline" onClick={() => void removeMember()}>Remove</button>
        </div>
      ) : (
        <div className="relative mt-1.5">
          <input id="member-id" value={memberInput} onChange={e => void enterMemberCode(e.target.value)} placeholder="K7T 4QD" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="input !h-12 text-center font-mono !text-xl font-black uppercase tracking-[0.3em]" />
          {memberBusy && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-ember-600"><Spinner className="h-4 w-4" /></span>}
        </div>
      )}
      {!member && <p className="mt-1.5 text-xs text-coffee-600">The customer finds it on their Rewards page. Points for this order go to that member.</p>}
    </div>
  );
  const hasPre = (reservation?.preOrderItems?.length ?? 0) > 0;
  const canStart = mode === "walkin" ? extraLines.length > 0 : !!reservation && ["pending", "confirmed", "arrived"].includes(reservation.status) && (hasPre || extraLines.length > 0);

  return (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:py-14">
      <Confetti fire={fire} />
      <PageHeader eyebrow="Counter workflow" title={<>Point of <span className="text-grad">sale</span></>}>Look up a reservation or ring up a walk-in, then take cash. Orders go straight to the kitchen board.</PageHeader>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <section className={`card p-6 ${order ? "opacity-50 saturate-50" : ""}`} aria-label="New order" inert={order ? true : undefined}>
          <div className="relative flex rounded-2xl bg-coffee-100 p-1" role="tablist" aria-label="Order type">
            {(["reservation", "walkin"] as const).map(m => (
              <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => setMode(m)} className="relative min-h-11 flex-1 rounded-xl py-2.5 text-sm font-bold">
                {mode === m && <motion.span layoutId="pos-mode" className="absolute inset-0 rounded-xl bg-white shadow-soft" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                <span className="relative inline-flex items-center gap-2"><Icon name={m === "reservation" ? "calendar" : "walk"} className="h-4 w-4" />{m === "reservation" ? "Reservation code" : "Walk-in"}</span>
              </button>
            ))}
          </div>

          {mode === "reservation" && (
            <div className="mt-5">
              <label className="block text-sm font-bold" htmlFor="pos-code">Reservation code</label>
              <div className="relative mt-1.5"><input id="pos-code" autoFocus value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} placeholder="K7T4QD" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="input !h-16 text-center font-mono !text-3xl font-black uppercase tracking-[0.4em]" />{looking && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-ember-600"><Spinner /></span>}</div>
              <AnimatePresence>
                {reservation && (
                  <motion.div initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className="mt-4 rounded-2xl bg-coffee-50 p-5">
                    <div className="flex items-start justify-between gap-3"><div><p className="font-display text-xl font-bold">{reservation.name}</p><p className="text-sm text-coffee-600">{reservation.partySize} guests · {niceDate(reservation.date)} · {niceTime(reservation.time)}</p>{reservation.phone && <p className="mt-0.5 flex items-center gap-1.5 text-sm text-coffee-600"><Icon name="phone" className="h-3.5 w-3.5" />{reservation.phone}</p>}</div><span className={`chip capitalize ${["cancelled", "completed"].includes(reservation.status) ? "bg-red-100 text-red-700" : "bg-green-100 text-green-800"}`}>{reservation.status}</span></div>
                    {reservation.notes && <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-100 px-3 py-2 text-sm"><Icon name="note" className="mt-0.5 h-4 w-4" />{reservation.notes}</p>}
                    {reservation.uid && <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-green-700"><Icon name="star" className="h-3.5 w-3.5" />Linked to a customer account: points will be awarded.</p>}
                    {hasPre ? <ul className="mt-3 space-y-1 text-sm">{reservation.preOrderItems!.map((l, i) => <li key={i}>{l.quantity} × {l.name ?? "item"}</li>)}</ul> : <p className="mt-3 text-sm text-coffee-600">No pre-order. Add items below.</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <div className="mt-6">
            <p className="text-sm font-bold">{mode === "walkin" ? "Add items" : "Add more items (optional)"}</p>
            <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Menu categories">
              {[{ id: "all", name: "All" }, ...menu.categories].map(c => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={`min-h-10 shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${cat === c.id ? "bg-coffee-900 text-white" : "bg-coffee-100 text-coffee-700 hover:bg-coffee-200"}`}>{c.name}</button>)}
            </div>
            <div className="mt-3 grid max-h-[360px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {!menu.items.length && [0, 1, 2, 3].map(i => <div key={i} className="skeleton h-16" />)}
              {shownItems.map(i => (
                <div key={i.id} className="relative flex items-stretch gap-1">
                  <motion.button type="button" whileTap={{ scale: 0.97 }} disabled={!i.available} onClick={() => bump(i.id, 1)} className="relative flex min-h-16 flex-1 items-center justify-between gap-2 rounded-2xl border border-coffee-100 bg-white p-3 text-left transition hover:border-ember-500 disabled:opacity-50">
                    <span className="min-w-0"><span className="block truncate text-sm font-bold">{i.name}</span><span className="text-xs text-coffee-600">{i.available ? `${peso(i.price)}${i.stock !== undefined ? ` · ${i.stock} left` : ""}` : "Sold out"}</span></span>
                    {extra[i.id] ? <motion.span key={extra[i.id]} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="grid h-7 min-w-7 place-items-center rounded-full bg-ember-500 px-1.5 text-xs font-bold text-white">{extra[i.id]}</motion.span> : <Icon name="plus" className="h-5 w-5 text-coffee-400" />}
                  </motion.button>
                  <button type="button" aria-pressed={!i.available} aria-label={i.available ? `Mark ${i.name} sold out` : `Mark ${i.name} back in stock`} title={i.available ? "Mark sold out" : "Back in stock"} onClick={() => void toggleSoldOut(i)} className={`grid w-11 shrink-0 place-items-center rounded-2xl border transition ${i.available ? "border-coffee-100 bg-white text-coffee-500 hover:border-red-400 hover:text-red-600" : "border-red-200 bg-red-50 text-red-600"}`}><Icon name="ban" className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
            <AnimatePresence>
              {extraLines.length > 0 && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <ul className="mt-3 divide-y divide-coffee-100 rounded-2xl border border-coffee-100 text-sm">
                    {extraLines.map(l => <li key={l.item.id} className="flex items-center justify-between gap-3 px-3 py-2"><span className="flex-1 truncate">{l.item.name}</span><button type="button" aria-label={`One less ${l.item.name}`} onClick={() => bump(l.item.id, -1)} className="grid h-10 w-10 place-items-center rounded-full border border-coffee-200"><Icon name="minus" className="h-4 w-4" /></button><span className="w-5 text-center font-bold tabular-nums">{l.q}</span><button type="button" aria-label={`One more ${l.item.name}`} onClick={() => bump(l.item.id, 1)} className="grid h-10 w-10 place-items-center rounded-full bg-coffee-900 text-white"><Icon name="plus" className="h-4 w-4" /></button><span className="w-20 text-right tabular-nums">{peso(l.item.price * l.q)}</span></li>)}
                  </ul>
                  <p className="mt-2 text-right text-sm font-bold">Added: {peso(extraTotal)}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {!order && (mode === "walkin" || (reservation && !reservation.uid)) && memberBox}

          <button type="button" disabled={!canStart || starting} onClick={() => void start()} className="btn-ember mt-6 w-full !py-4 text-base">{starting ? <Spinner /> : mode === "walkin" ? "Start walk-in order" : "Start order"}</button>
          {reservation && ["cancelled", "completed"].includes(reservation.status) && <p className="mt-2 text-center text-xs text-red-600" role="alert">This reservation is {reservation.status}.</p>}
        </section>

        <section className="card h-fit p-6 lg:sticky lg:top-28" aria-label="Payment">
          <h2 className="font-display text-xl font-bold">Take cash</h2>
          {!order ? <div className="mt-4"><Empty icon="cash" title="No open order">Start an order on the left, then take payment here.</Empty></div> : paid ? (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-4 text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-green-700"><Icon name="check" className="h-8 w-8" strokeWidth={3} /></div>
              <p className="mt-3 font-display text-2xl font-bold">Paid {peso(paid.total)}</p>
              <p className="mt-1 text-sm text-coffee-600">Call number <b className="font-mono text-lg">#{shortId(order.id)}</b>. It's on the kitchen board.</p>
              <div className="mt-4 rounded-2xl bg-coffee-900 py-5 text-white"><p className="text-[11px] font-bold uppercase tracking-[0.24em] text-orange-300">Give change</p><p className="font-display text-5xl font-extrabold tabular-nums"><CountUp value={paid.change} prefix="₱" decimals={2} duration={0.7} /></p></div>
              {paid.points > 0 && <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-bold text-green-700"><Icon name="star" className="h-4 w-4" />{paid.points} loyalty point{paid.points > 1 ? "s" : ""} awarded</p>}
              <div className="mt-5 grid grid-cols-2 gap-3"><button type="button" className="btn-ghost" onClick={() => window.print()}><Icon name="print" className="h-4 w-4" /> Receipt</button><button type="button" className="btn-primary" onClick={reset}>New order</button></div>

              <div className="print-area hidden text-left font-mono text-sm print:block">
                <p className="text-center text-lg font-bold">{cafeName}</p>
                <p className="text-center">Order #{shortId(order.id)} · {new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</p>
                <hr className="my-2 border-black" />
                {order.items.map((l, i) => <p key={i} className="flex justify-between"><span>{l.quantity} × {l.name}</span><span>{peso(l.price * l.quantity)}</span></p>)}
                <hr className="my-2 border-black" />
                <p className="flex justify-between font-bold"><span>Total</span><span>{peso(paid.total)}</span></p>
                <p className="flex justify-between"><span>Cash</span><span>{peso(paid.tendered)}</span></p>
                <p className="flex justify-between"><span>Change</span><span>{peso(paid.change)}</span></p>
                <p className="mt-3 text-center">Thank you!</p>
              </div>
            </motion.div>
          ) : (
            <div className="mt-4">
              <p className="text-xs text-coffee-600">Order <b className="font-mono text-sm">#{shortId(order.id)}</b>{order.reservationId ? " · reservation" : " · walk-in"}</p>
              <ul className="mt-3 divide-y divide-coffee-100 rounded-2xl border border-coffee-100">{order.items.map((l, i) => <li key={i} className="flex justify-between gap-3 px-4 py-2.5 text-sm"><span>{l.quantity} × {l.name}</span><span className="tabular-nums text-coffee-700">{peso(l.price * l.quantity)}</span></li>)}</ul>
              {!order.uid || order.linkedBy === "member-code" ? memberBox : <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-green-800"><Icon name="star" className="h-3.5 w-3.5" />Points go to the customer's account.</p>}
              <div className="mt-4 flex items-baseline justify-between"><span className="font-bold">Total</span><span className="font-display text-4xl font-extrabold tabular-nums">{peso(total)}</span></div>
              <div className="mt-4 flex flex-wrap gap-2">{quick.map(a => <button key={a} type="button" onClick={() => setTendered(String(a))} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-bold tabular-nums transition active:scale-95 ${tend === a ? "border-coffee-900 bg-coffee-900 text-white" : "border-coffee-200 bg-white hover:border-ember-500"}`}>{peso(a)}</button>)}</div>
              <label className="sr-only" htmlFor="tendered">Cash tendered</label>
              <input id="tendered" type="number" min="0" step="0.01" inputMode="decimal" value={tendered} onChange={e => setTendered(e.target.value)} onKeyDown={e => e.key === "Enter" && void pay()} placeholder="Cash received" className="input mt-3 !h-14 !text-xl font-bold tabular-nums" />
              <AnimatePresence mode="wait">
                {tend > 0 && <motion.p key={tend >= total ? "ok" : "short"} role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`mt-3 rounded-xl px-4 py-3 text-center text-sm font-bold ${tend >= total ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{tend >= total ? `Change due: ${peso(change)}` : `${peso(total - tend)} short`}</motion.p>}
              </AnimatePresence>
              <button type="button" disabled={paying || tend < total || total <= 0} onClick={() => void pay()} className="btn mt-4 w-full !bg-green-600 !py-4 text-base text-white hover:!bg-green-700">{paying ? <Spinner /> : "Mark paid"}</button>
              <button type="button" disabled={voiding} className="mt-2 flex w-full items-center justify-center gap-1.5 py-3 text-xs font-semibold text-red-700 underline" onClick={() => void voidOrder()}>{voiding ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="trash" className="h-3.5 w-3.5" />} Void this order</button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
