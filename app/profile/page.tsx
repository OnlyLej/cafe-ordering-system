// app/profile/page.tsx
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, Gate, PageHeader, Spinner, Stagger, Item, itemVariant } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { niceDate, niceTime, peso } from "@/lib/format";
import { FINISHED_STATUSES, shortId, STATUS_LABEL } from "@/lib/orders";
import type { Order, Reservation } from "@/lib/types";

const tone: Record<string, string> = { pending: "bg-amber-100 text-amber-800", confirmed: "bg-blue-100 text-blue-800", arrived: "bg-green-100 text-green-800", cancelled: "bg-red-100 text-red-700", completed: "bg-green-100 text-green-800", active: "bg-amber-100 text-amber-800", preparing: "bg-blue-100 text-blue-800", ready: "bg-green-100 text-green-800", paid: "bg-green-100 text-green-800", unpaid: "bg-amber-100 text-amber-800" };
const Pill = ({ s, label }: { s: string; label?: string }) => <span className={`chip capitalize ${tone[s] ?? "bg-coffee-100 text-coffee-700"}`}>{label ?? s}</span>;
const isDone = (status: string) => (FINISHED_STATUSES as readonly string[]).includes(status);

/** Received, Preparing, Ready: where an open order is right now. */
function Tracker({ status }: { status: string }) {
  const steps = ["active", "preparing", "ready"];
  const at = Math.max(0, steps.indexOf(status));
  return (
    <ol className="mt-3 flex items-center gap-2" aria-label={`Order status: ${STATUS_LABEL[status] ?? status}`}>
      {steps.map((st, i) => (
        <li key={st} className="flex flex-1 items-center gap-2" aria-current={i === at ? "step" : undefined}>
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i <= at ? "bg-ember-500 text-white" : "bg-coffee-100 text-coffee-500"}`}>{i < at ? <Icon name="check" className="h-4 w-4" strokeWidth={3} /> : i + 1}</span>
          <span className={`text-xs font-bold ${i <= at ? "text-coffee-900" : "text-coffee-500"}`}>{STATUS_LABEL[st]}</span>
          {i < steps.length - 1 && <span aria-hidden className={`h-0.5 flex-1 rounded ${i < at ? "bg-ember-500" : "bg-coffee-100"}`} />}
        </li>
      ))}
    </ol>
  );
}

export default function ProfilePage() { return <Gate title="Sign in to see your account" text="Your reservations, orders, and points live here."><Inner /></Gate>; }

function Inner() {
  const { user, role, isStaff, call, reauth, signOut } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>();
  const [reservations, setReservations] = useState<Reservation[]>();
  const [cancelling, setCancelling] = useState("");
  const [copied, setCopied] = useState("");
  const [removing, setRemoving] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    const [o, r] = await Promise.allSettled([call<Order[]>("/orders"), call<Reservation[]>("/reservations")]);
    setOrders(o.status === "fulfilled" ? o.value : []); setReservations(r.status === "fulfilled" ? r.value : []);
    if (o.status === "rejected" || r.status === "rejected") toast("Some of your history could not be loaded", "err");
  }, [call, toast]);
  useEffect(() => { void load(); }, [load]);

  // While an order is being made, keep its status fresh.
  const hasOpen = orders?.some(o => !isDone(o.status)) ?? false;
  useEffect(() => {
    if (!hasOpen) return;
    const t = setInterval(() => { if (!document.hidden) void call<Order[]>("/orders").then(setOrders).catch(() => {}); }, 8000);
    return () => clearInterval(t);
  }, [hasOpen, call]);

  async function cancel(r: Reservation) {
    if (!confirm(`Cancel your reservation on ${niceDate(r.date)} at ${niceTime(r.time)}?`)) return;
    setCancelling(r.id);
    try { await call(`/reservations/${r.id}`, { method: "DELETE" }); toast("Reservation cancelled", "info"); await load(); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not cancel", "err"); }
    finally { setCancelling(""); }
  }
  async function removeOrder(o: Order) {
    setRemoving(o.id);
    try { await call(`/orders/${o.id}`, { method: "DELETE" }); setOrders(list => list?.filter(x => x.id !== o.id)); toast("Removed from your history", "info"); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not remove it", "err"); }
    finally { setRemoving(""); }
  }
  async function clearHistory() {
    if (!confirm("Remove all finished orders from your history? The cafe keeps its own sales records.")) return;
    setRemoving("all");
    try { await call("/orders", { method: "DELETE" }); toast("Order history cleared", "info"); await load(); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not clear your history", "err"); }
    finally { setRemoving(""); }
  }
  async function deleteAccount() {
    if (confirmText !== "DELETE" || working) return;
    setWorking(true);
    try {
      await reauth();
      await call("/account", { method: "DELETE", body: JSON.stringify({ confirm: "DELETE" }) });
      toast("Your account was deleted", "info");
      await signOut().catch(() => {});
    } catch (e) { toast(e instanceof Error ? e.message : "Could not delete your account", "err"); setWorking(false); }
  }
  const copy = async (code?: string) => { if (!code) return; try { await navigator.clipboard.writeText(code); setCopied(code); setTimeout(() => setCopied(""), 1500); } catch { /* ignore */ } };
  const hasFinished = orders?.some(o => isDone(o.status)) ?? false;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow={role === "customer" ? "Your account" : `${role} account`} title={<>Hi, <span className="text-grad">{(user?.displayName ?? "friend").split(" ")[0]}</span></>}>Your reservation codes, orders, and rewards in one place.</PageHeader>

      {isStaff && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-coffee-900 p-5 text-white">
          <p className="font-display text-lg font-bold">Staff shortcuts</p>
          <div className="flex flex-wrap gap-2"><Link href="/pos" className="btn-ember btn-sm">Open POS</Link><Link href="/kitchen" className="btn btn-sm !border !border-white/25 text-white hover:!bg-white/10">Kitchen</Link><Link href="/admin" className="btn btn-sm !border !border-white/25 text-white hover:!bg-white/10">Admin panel</Link></div>
        </motion.div>
      )}

      <Stagger className="mt-8 grid gap-4 sm:grid-cols-2">
        <Item variants={itemVariant}><Link href="/loyalty" className="card group flex h-full items-center gap-4 p-5 transition-shadow hover:shadow-lift"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-orange-100 text-ember-600 transition group-hover:rotate-12"><Icon name="star" className="h-7 w-7" /></span><div><p className="font-display text-lg font-bold">Loyalty card</p><p className="text-sm text-coffee-600">Points and rewards</p></div></Link></Item>
        <Item variants={itemVariant}><Link href="/reserve" className="card group flex h-full items-center gap-4 p-5 transition-shadow hover:shadow-lift"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-coffee-700 transition group-hover:rotate-12"><Icon name="calendar" className="h-7 w-7" /></span><div><p className="font-display text-lg font-bold">New reservation</p><p className="text-sm text-coffee-600">Book a table</p></div></Link></Item>
      </Stagger>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold">Reservation codes</h2>
        <p className="mt-1 text-sm text-coffee-600">Say your code at the counter when you arrive.</p>
        <div className="mt-4 space-y-3">
          {!reservations && <div className="skeleton h-24" />}
          {reservations && !reservations.length && <Empty icon="calendar" title="No reservations yet" action={<Link href="/reserve" className="btn-ember btn-sm">Reserve a table</Link>}>Book while signed in and it will show up here.</Empty>}
          <AnimatePresence initial={false}>
            {reservations?.map(r => (
              <motion.article key={r.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="card flex flex-wrap items-center gap-4 !rounded-2xl p-4">
                <div className="min-w-0 flex-1"><p className="font-bold">{niceDate(r.date)} · {niceTime(r.time)}</p><p className="mt-0.5 text-sm text-coffee-600">{r.partySize} guest{r.partySize > 1 ? "s" : ""}{r.preOrderItems?.length ? ` · ${r.preOrderItems.reduce((n, l) => n + l.quantity, 0)} pre-ordered` : ""}</p><div className="mt-2"><Pill s={r.status} /></div></div>
                <button type="button" onClick={() => void copy(r.code)} className="min-h-11 rounded-xl bg-coffee-900 px-4 py-2.5 font-mono text-lg font-black tracking-[0.25em] text-white transition active:scale-95" aria-label={`Copy code ${r.code}`}>{copied === r.code ? "COPIED" : r.code}</button>
                {["pending", "confirmed"].includes(r.status) && <button type="button" disabled={cancelling === r.id} onClick={() => void cancel(r)} className="btn-ghost btn-sm !text-red-600">{cancelling === r.id ? <Spinner className="h-4 w-4" /> : "Cancel"}</button>}
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">Order history</h2>
          {hasFinished && <button type="button" disabled={removing === "all"} onClick={() => void clearHistory()} className="btn-ghost btn-sm">{removing === "all" ? <Spinner className="h-4 w-4" /> : <Icon name="trash" className="h-4 w-4" />} Clear finished orders</button>}
        </div>
        <div className="mt-4 space-y-3">
          {!orders && <div className="skeleton h-20" />}
          {orders && !orders.length && <Empty icon="receipt" title="No orders yet">Orders appear here after staff start them from your reservation code.</Empty>}
          <AnimatePresence initial={false}>
            {orders?.map((o, i) => (
              <motion.article key={o.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ delay: Math.min(i, 6) * 0.04 }} className="card !rounded-2xl p-4">
                <div className="flex items-center justify-between gap-3"><p className="font-bold">Order #{shortId(o.id)}</p><p className="font-display text-xl font-bold tabular-nums">{peso(Number(o.totals?.total ?? 0))}</p></div>
                <p className="mt-1 text-sm text-coffee-600">{o.items?.map(l => `${l.quantity}× ${l.name}`).join(", ")}</p>
                {!isDone(o.status) && <Tracker status={o.status} />}
                {o.status === "ready" && <p role="status" className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-sm font-bold text-green-800">Your order is ready. Come pick it up at the counter.</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Pill s={o.status} label={STATUS_LABEL[o.status]} /><Pill s={o.paymentStatus} />{o.createdAt && <span className="text-xs text-coffee-600">{niceDate(o.createdAt)}</span>}
                  {isDone(o.status) && <button type="button" disabled={removing === o.id} onClick={() => void removeOrder(o)} aria-label={`Remove order ${shortId(o.id)} from my history`} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-coffee-600 hover:bg-red-50 hover:text-red-700">{removing === o.id ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="trash" className="h-3.5 w-3.5" />} Remove</button>}
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      </section>

      <section className="mt-12 rounded-3xl border border-red-200 bg-red-50/50 p-6" aria-labelledby="danger-title">
        <h2 id="danger-title" className="flex items-center gap-2 font-display text-xl font-bold text-red-800"><Icon name="alert" className="h-5 w-5" />Delete my account</h2>
        {role === "admin" ? (
          <p className="mt-2 text-sm text-red-900">The owner account can't be deleted here. Give the owner role to someone else first.</p>
        ) : !deleting ? (
          <>
            <p className="mt-2 max-w-xl text-sm text-red-900">This permanently removes your sign-in, loyalty points, song requests and reservations. Past orders stay in the cafe's sales records, but they are no longer linked to you. This can't be undone.</p>
            <button type="button" className="btn-danger mt-4" onClick={() => setDeleting(true)}><Icon name="userX" className="h-4 w-4" /> Delete my account</button>
          </>
        ) : (
          <form className="mt-3 max-w-md" onSubmit={e => { e.preventDefault(); void deleteAccount(); }}>
            <label className="block text-sm font-bold text-red-900" htmlFor="confirm-delete">Type DELETE to confirm</label>
            <input id="confirm-delete" className="input mt-1.5 font-mono uppercase" value={confirmText} onChange={e => setConfirmText(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
            <p className="mt-2 text-xs text-red-900">You'll be asked to sign in with Google once more to prove it's you.</p>
            <div className="mt-4 flex gap-2"><button type="submit" className="btn-danger" disabled={confirmText !== "DELETE" || working}>{working ? <Spinner className="h-4 w-4" /> : "Permanently delete"}</button><button type="button" className="btn-ghost" disabled={working} onClick={() => { setDeleting(false); setConfirmText(""); }}>Keep my account</button></div>
          </form>
        )}
      </section>
    </main>
  );
}
