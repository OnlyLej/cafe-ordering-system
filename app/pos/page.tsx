// app/pos/page.tsx
"use client";

import Link from "next/link";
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
import { Receipt, printReceipt, type ReceiptData } from "@/components/receipt";
import { useSettings } from "@/components/use-settings";
import { type Discount } from "@/lib/pricing";
import RefundDialog from "@/components/refund-dialog";

const timeAgo = (iso?: string) => { const m = iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) : 0; return m < 1 ? "just now" : `${m} min ago`; };

type Paid = { total: number; tendered: number; change: number; points: number; tip?: number; feedbackCode?: string };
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
  const [tip, setTip] = useState("");
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [paid, setPaid] = useState<Paid>();
  const [fire, setFire] = useState(0);
  const [member, setMember] = useState<MemberInfo | null>(null);
  const [memberBusy, setMemberBusy] = useState(false);
  const { settings } = useSettings();
  const cafeName = settings.cafeName;
  const [dType, setDType] = useState<"percent" | "amount">("percent");
  const [dValue, setDValue] = useState("");
  const [dReason, setDReason] = useState("");
  const [note, setNote] = useState("");
  const [label, setLabel] = useState("");
  const [openOrders, setOpenOrders] = useState<Order[]>([]);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [saving, setSaving] = useState(false);
  const [onDuty, setOnDuty] = useState<{ staffId: string; staffName: string }[]>([]);
  const [shiftOpen, setShiftOpen] = useState<boolean | null>(null);
  const [barista, setBarista] = useState("");
  const [paidToday, setPaidToday] = useState<Order[]>([]);
  const [showPaid, setShowPaid] = useState(false);
  const [revising, setRevising] = useState<Order | null>(null);

  const loadMenu = useCallback(() => fetch("/api/v1/menu", { cache: "no-store" }).then(r => r.json()).then(b => setMenu(b.data)).catch(() => toast("Could not load the menu", "err")), [toast]);
  useEffect(() => { void loadMenu(); }, [loadMenu]);

  const loadOpen = useCallback(async () => { try { setOpenOrders((await call<Order[]>("/admin/orders")).filter(o => o.paymentStatus !== "paid")); } catch { /* the list is a convenience */ } }, [call]);
  const loadShift = useCallback(async () => { try { const d = await call<{ current: unknown; onDuty: { staffId: string; staffName: string }[] }>("/admin/shifts"); setOnDuty(d.onDuty); setShiftOpen(Boolean(d.current)); } catch { /* optional */ } }, [call]);
  const loadPaid = useCallback(async () => { try { setPaidToday(await call<Order[]>("/admin/orders?scope=paid")); } catch { /* optional */ } }, [call]);
  useEffect(() => { void loadOpen(); void loadShift(); }, [loadOpen, loadShift]);
  useEffect(() => { if (showPaid) void loadPaid(); }, [showPaid, loadPaid]);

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
  const tipNum = settings.pos.tips ? Math.max(0, Number(tip) || 0) : 0;
  const due = Math.round((total + tipNum) * 100) / 100;
  const change = Math.round((tend - due) * 100) / 100;
  const quick = useMemo(() => [...new Set([Math.ceil(total), 100, 200, 500, 1000].filter(n => n >= total))].sort((a, b) => a - b).slice(0, 5), [total]);

  async function start() {
    if (starting) return; setStarting(true);
    try {
      const items = extraLines.map(l => ({ itemId: l.item.id, quantity: l.q }));
      const memberCode = member && (mode === "walkin" || (reservation && !reservation.uid)) ? member.memberCode : undefined;
      const discount = settings.pos.discounts && Number(dValue) > 0 ? { type: dType, value: Number(dValue), reason: dReason || undefined } : undefined;
      const who = onDuty.find(s => s.staffId === barista);
      const extras = { discount, note: note || undefined, label: label || undefined, barista: who ? { id: who.staffId, name: who.staffName } : undefined };
      const body = mode === "reservation" ? { reservationId: reservation!.id, items, memberCode, ...extras } : { walkin: true, items, memberCode, ...extras };
      const o = await call<Order>("/pos/start", { method: "POST", body: JSON.stringify(body) });
      setOrder(o); setExtra({}); setTendered(""); setPaid(undefined); void loadOpen();
      toast(`Order #${shortId(o.id)} sent to the kitchen`);
      void loadMenu();
    } catch (e) { toast(e instanceof Error ? e.message : "Could not start the order", "err"); }
    finally { setStarting(false); }
  }

  async function pay() {
    if (!order || paying || tend < total) return; setPaying(true);
    try {
      const r = await call<Paid>("/payments/cash", { method: "POST", body: JSON.stringify({ orderId: order.id, tendered: tend, tip: tipNum || undefined }) });
      setPaid(r); setFire(f => f + 1); void loadOpen();
      setReceipt(buildReceipt(order, r));
      if (settings.pos.autoPrintReceipt) printReceipt();
    }
    catch (e) { toast(e instanceof Error ? e.message : "Payment failed", "err"); }
    finally { setPaying(false); }
  }

  /** Voids an unpaid order so it leaves the kitchen board and any counted stock goes back. */
  async function voidOrder() {
    if (!order || voiding) return;
    let reason: string | undefined;
    if (settings.pos.voidReasonRequired) { reason = window.prompt(`Why is order #${shortId(order.id)} being voided?`)?.trim(); if (!reason) return; }
    else if (!confirm(`Void order #${shortId(order.id)}? It will be removed from the kitchen.`)) return;
    setVoiding(true);
    try { await call(`/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled", reason }) }); toast("Order voided", "info"); reset(); void loadMenu(); void loadOpen(); }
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

  function buildReceipt(o: Order, r: Paid | null): ReceiptData {
    const t = o.totals;
    return { cafeName, header: settings.pos.receiptHeader, address: settings.pos.receiptShowAddress ? settings.address : "", phone: settings.pos.receiptShowAddress ? settings.phone : "", footer: settings.pos.receiptFooter, paperMm: settings.pos.receiptPaperMm,
      orderNo: shortId(o.id), cashier: settings.pos.receiptShowStaff ? (o.paidByName ?? o.cashierName) : undefined, barista: settings.pos.receiptShowStaff ? o.baristaName : undefined, printer: settings.pos.receiptPrinter, label: o.label, note: o.note, createdAt: o.createdAt, paidAt: new Date().toISOString(), lines: o.items.map(l => ({ name: l.name, quantity: l.quantity, price: l.price })),
      totals: { subtotal: t.subtotal, discount: t.discount, service: t.service, tax: t.tax, total: t.total }, taxPercent: o.rates?.tax ?? settings.pos.taxPercent, serviceLabel: o.rates?.service ?? settings.pos.serviceChargePercent, tip: r?.tip ?? o.tip, feedbackUrl: (r?.feedbackCode ?? o.feedbackCode) && settings.features.feedback ? `${window.location.origin}/feedback?c=${r?.feedbackCode ?? o.feedbackCode}` : undefined, discountReason: o.discount?.reason,
      tendered: r?.tendered, change: r?.change, points: settings.pos.receiptShowPoints ? r?.points : 0, memberName: member?.name, paid: Boolean(r) };
  }
  /** Brings an unpaid order back to the payment panel, e.g. after a refresh or a shift change. */
  function resume(o: Order) { setOrder(o); setPaid(undefined); setReceipt(null); setTendered(""); setMember(null); toast(`Resumed order #${shortId(o.id)}`, "info"); }
  async function applyAdjust(patch: { discount?: Discount | null; note?: string; label?: string }) {
    if (!order || saving) return; setSaving(true);
    try { const o = await call<Order>(`/orders/${order.id}/adjust`, { method: "PATCH", body: JSON.stringify(patch) }); setOrder(prev => prev && { ...prev, ...o }); toast("Order updated", "info"); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not update the order", "err"); }
    finally { setSaving(false); }
  }

  function reset() { setTip(""); setReceipt(null); setDValue(""); setDReason(""); setNote(""); setLabel(""); setMember(null); setMemberInput(""); setOrder(undefined); setPaid(undefined); setReservation(undefined); setCode(""); setExtra({}); setTendered(""); }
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
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <Confetti fire={fire} />
      <Receipt data={receipt} />
      <RefundDialog order={revising} onClose={() => setRevising(null)} onDone={() => { setRevising(null); void loadPaid(); void loadOpen(); void loadMenu(); }} />
      <PageHeader eyebrow="Counter workflow" title={<>Point of <span className="text-grad">sale</span></>}>Look up a reservation or ring up a walk-in, then take cash. Orders go straight to the kitchen board.</PageHeader>

      {shiftOpen === false && <p className={`mt-6 flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold ${settings.pos.requireShift ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}><Icon name="clock" className="h-5 w-5" />You're not clocked in, so cash isn't counted in a drawer. <Link href="/admin/shifts" className="underline">Clock in</Link></p>}

      <section className="card mt-6 p-4 sm:p-5" aria-label="Paid orders">
        <button type="button" aria-expanded={showPaid} onClick={() => setShowPaid(v => !v)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left"><span className="font-display text-lg font-bold">Paid orders: refund or edit</span><motion.span animate={{ rotate: showPaid ? 180 : 0 }} aria-hidden className="text-coffee-400">▾</motion.span></button>
        <AnimatePresence initial={false}>
          {showPaid && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              {!paidToday.length ? <p className="pt-2 text-sm text-coffee-600">No paid orders in the last 18 hours.</p> : (
                <ul className="mt-2 space-y-2">{paidToday.map(o => (
                  <li key={o.id} className="flex items-center gap-3 rounded-2xl border border-coffee-100 bg-coffee-50/60 px-3 py-2.5">
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold"><span className="font-mono">#{shortId(o.id)}</span>{o.label ? ` · ${o.label}` : ""} · {peso(o.totals.total)}</p><p className="truncate text-xs text-coffee-600">{o.items.reduce((n, l) => n + l.quantity, 0)} items{o.paidByName || o.cashierName ? ` · cashier ${o.paidByName ?? o.cashierName}` : ""}{o.baristaName ? ` · barista ${o.baristaName}` : ""}{o.revisions?.length ? " · edited" : ""}</p></div>
                    <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => { setReceipt(buildReceipt(o, { tendered: o.tendered, change: o.change, points: o.pointsEarned } as Paid)); printReceipt(); }} aria-label={`Reprint receipt ${shortId(o.id)}`}><Icon name="print" className="h-4 w-4" /></button>
                    <button type="button" className="btn-primary btn-sm shrink-0" onClick={() => setRevising(o)}>Refund / edit</button>
                  </li>))}</ul>
              )}
              {!settings.pos.staffCanRefund && <p className="mt-3 text-xs text-coffee-500">Only the owner can refund right now. The owner can allow staff in Cafe settings.</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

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

          {!order && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-bold">Table / name <span className="font-normal text-coffee-500">(optional)</span><input className="input mt-1.5" maxLength={30} value={label} onChange={e => setLabel(e.target.value)} placeholder="Table 4, Takeaway…" /></label>
              {settings.pos.orderNotes && <label className="block text-sm font-bold">Kitchen note <span className="font-normal text-coffee-500">(optional)</span><input className="input mt-1.5" maxLength={140} value={note} onChange={e => setNote(e.target.value)} placeholder="No ice, extra hot…" /></label>}
              <label className="block text-sm font-bold">Barista <span className="font-normal text-coffee-500">(optional)</span>
                <select className="input mt-1.5" value={barista} onChange={e => setBarista(e.target.value)}><option value="">Whoever starts it in the kitchen</option>{onDuty.map(s => <option key={s.staffId} value={s.staffId}>{s.staffName}</option>)}</select>
              </label>
              {settings.pos.discounts && (
                <div className="sm:col-span-2">
                  <p className="text-sm font-bold">Discount <span className="font-normal text-coffee-500">(optional)</span></p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <div className="flex rounded-2xl bg-coffee-100 p-1">{(["percent", "amount"] as const).map(t => <button key={t} type="button" aria-pressed={dType === t} onClick={() => setDType(t)} className={`min-h-10 rounded-xl px-4 text-sm font-bold ${dType === t ? "bg-white shadow-soft" : "text-coffee-600"}`}>{t === "percent" ? "%" : "₱"}</button>)}</div>
                    <input className="input !h-12 w-28 tabular-nums" type="number" inputMode="decimal" min="0" value={dValue} onChange={e => setDValue(e.target.value)} placeholder="0" aria-label="Discount value" />
                    <input className="input !h-12 min-w-40 flex-1" maxLength={80} value={dReason} onChange={e => setDReason(e.target.value)} placeholder="Reason (senior, staff, promo)" aria-label="Discount reason" />
                  </div>
                </div>
              )}
            </div>
          )}

          {!order && settings.pos.taxPercent > 0 && <p className="mt-4 text-xs text-coffee-600">Tax of {settings.pos.taxPercent}% is added when the order starts.</p>}
          <button type="button" disabled={!canStart || starting} onClick={() => void start()} className="btn-ember mt-6 w-full !py-4 text-base">{starting ? <Spinner /> : mode === "walkin" ? "Start walk-in order" : "Start order"}</button>
          {reservation && ["cancelled", "completed"].includes(reservation.status) && <p className="mt-2 text-center text-xs text-red-600" role="alert">This reservation is {reservation.status}.</p>}
        </section>

        <section className="card h-fit p-6 lg:sticky lg:top-28" aria-label="Payment">
          <h2 className="font-display text-xl font-bold">Take cash</h2>
          {!order ? (
            <div className="mt-4 space-y-4">
              <Empty icon="cash" title="No open order">Start an order on the left, then take payment here.</Empty>
              {openOrders.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-coffee-600">Unpaid orders ({openOrders.length})</p>
                  <ul className="mt-2 space-y-2">
                    {openOrders.map(o => (
                      <li key={o.id} className="flex items-center gap-3 rounded-2xl border border-coffee-100 bg-coffee-50/60 px-3 py-2.5">
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold"><span className="font-mono">#{shortId(o.id)}</span>{o.label ? ` · ${o.label}` : ""}</p><p className="text-xs text-coffee-600">{o.items.reduce((n, l) => n + l.quantity, 0)} items · {peso(o.totals.total)} · {timeAgo(o.createdAt)}</p></div>
                        <button type="button" className="btn-primary btn-sm" onClick={() => resume(o)}>Take payment</button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : paid ? (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-4 text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-green-700"><Icon name="check" className="h-8 w-8" strokeWidth={3} /></div>
              <p className="mt-3 font-display text-2xl font-bold">Paid {peso(paid.total)}</p>
              <p className="mt-1 text-sm text-coffee-600">Call number <b className="font-mono text-lg">#{shortId(order.id)}</b>. It's on the kitchen board.</p>
              <div className="mt-4 rounded-2xl bg-coffee-900 py-5 text-white"><p className="text-[11px] font-bold uppercase tracking-[0.24em] text-orange-300">Give change</p><p className="font-display text-5xl font-extrabold tabular-nums"><CountUp value={paid.change} prefix="₱" decimals={2} duration={0.7} /></p></div>
              {paid.points > 0 && <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-bold text-green-700"><Icon name="star" className="h-4 w-4" />{paid.points} loyalty point{paid.points > 1 ? "s" : ""} awarded</p>}
              <div className="mt-5 grid grid-cols-2 gap-3"><button type="button" className="btn-ghost" onClick={() => { setReceipt(buildReceipt(order, paid)); printReceipt(); }}><Icon name="print" className="h-4 w-4" /> Receipt</button><button type="button" className="btn-primary" onClick={reset}>New order</button></div>

            </motion.div>
          ) : (
            <div className="mt-4">
              <p className="text-xs text-coffee-600">Order <b className="font-mono text-sm">#{shortId(order.id)}</b>{order.reservationId ? " · reservation" : " · walk-in"}</p>
              <ul className="mt-3 divide-y divide-coffee-100 rounded-2xl border border-coffee-100">{order.items.map((l, i) => <li key={i} className="flex justify-between gap-3 px-4 py-2.5 text-sm"><span>{l.quantity} × {l.name}</span><span className="tabular-nums text-coffee-700">{peso(l.price * l.quantity)}</span></li>)}</ul>
              {!order.uid || order.linkedBy === "member-code" ? memberBox : <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-green-800"><Icon name="star" className="h-3.5 w-3.5" />Points go to the customer's account.</p>}
              {order.label && <p className="mt-3 text-sm font-semibold">For: {order.label}</p>}
              {order.note && <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-100 px-3 py-2 text-sm"><Icon name="note" className="mt-0.5 h-4 w-4" />{order.note}</p>}
              {settings.pos.discounts && !order.discount && (
                <button type="button" disabled={saving} className="mt-3 text-xs font-bold text-ember-600 underline" onClick={() => { const v = Number(window.prompt("Discount in % (e.g. 20 for 20%)") ?? 0); if (v > 0) void applyAdjust({ discount: { type: "percent", value: v, reason: window.prompt("Reason (optional)") || undefined } }); }}>Add a discount</button>
              )}
              {order.discount && <button type="button" disabled={saving} className="mt-3 text-xs font-bold text-red-700 underline" onClick={() => void applyAdjust({ discount: null })}>Remove discount</button>}
              {(order.totals.discount || order.totals.tax || order.totals.service) ? (
                <dl className="mt-3 space-y-1 text-sm text-coffee-700">
                  <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{peso(order.totals.subtotal)}</dd></div>
                  {order.totals.discount ? <div className="flex justify-between text-green-700"><dt>Discount{order.discount?.reason ? ` (${order.discount.reason})` : ""}</dt><dd className="tabular-nums">−{peso(order.totals.discount)}</dd></div> : null}
                  {order.totals.service ? <div className="flex justify-between"><dt>Service charge {order.rates?.service ?? settings.pos.serviceChargePercent}%</dt><dd className="tabular-nums">{peso(order.totals.service)}</dd></div> : null}
                  {order.totals.tax ? <div className="flex justify-between"><dt>Tax {order.rates?.tax ?? settings.pos.taxPercent}%</dt><dd className="tabular-nums">{peso(order.totals.tax)}</dd></div> : null}
                </dl>
              ) : null}
              <div className="mt-4 flex items-baseline justify-between"><span className="font-bold">Total</span><span className="font-display text-4xl font-extrabold tabular-nums">{peso(total)}</span></div>
              {settings.pos.tips && (
                <div className="mt-4"><p className="text-xs font-bold uppercase tracking-wider text-coffee-600">Tip <span className="font-normal normal-case">(optional)</span></p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {[0, 5, 10, 15].map(p => { const v = p ? Math.round(total * p) / 100 : 0; const on = Number(tip || 0) === v; return <button key={p} type="button" aria-pressed={on} onClick={() => setTip(v ? String(v) : "")} className={`min-h-10 rounded-full border px-3.5 text-sm font-bold ${on ? "border-coffee-900 bg-coffee-900 text-white" : "border-coffee-200"}`}>{p ? `${p}%` : "No tip"}</button>; })}
                    <input aria-label="Custom tip" className="input !h-10 !w-24 tabular-nums" type="number" inputMode="decimal" min="0" placeholder="₱" value={tip} onChange={e => setTip(e.target.value)} />
                  </div>
                  {tipNum > 0 && <p className="mt-2 text-sm font-semibold">Customer pays {peso(due)} (total {peso(total)} + tip {peso(tipNum)})</p>}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">{quick.map(a => <button key={a} type="button" onClick={() => setTendered(String(a))} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-bold tabular-nums transition active:scale-95 ${tend === a ? "border-coffee-900 bg-coffee-900 text-white" : "border-coffee-200 bg-white hover:border-ember-500"}`}>{peso(a)}</button>)}</div>
              <label className="sr-only" htmlFor="tendered">Cash tendered</label>
              <input id="tendered" type="number" min="0" step="0.01" inputMode="decimal" value={tendered} onChange={e => setTendered(e.target.value)} onKeyDown={e => e.key === "Enter" && void pay()} placeholder="Cash received" className="input mt-3 !h-14 !text-xl font-bold tabular-nums" />
              <AnimatePresence mode="wait">
                {tend > 0 && <motion.p key={tend >= due ? "ok" : "short"} role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`mt-3 rounded-xl px-4 py-3 text-center text-sm font-bold ${tend >= due ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{tend >= total ? `Change due: ${peso(change)}` : `${peso(total - tend)} short`}</motion.p>}
              </AnimatePresence>
              <button type="button" disabled={paying || tend < due || total <= 0} onClick={() => void pay()} className="btn mt-4 w-full !bg-green-600 !py-4 text-base text-white hover:!bg-green-700">{paying ? <Spinner /> : "Mark paid"}</button>
              <button type="button" disabled={voiding} className="mt-2 flex w-full items-center justify-center gap-1.5 py-3 text-xs font-semibold text-red-700 underline" onClick={() => void voidOrder()}>{voiding ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="trash" className="h-3.5 w-3.5" />} Void this order</button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
