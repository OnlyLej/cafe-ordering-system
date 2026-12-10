"use client";

import { useState } from "react";
import { auth } from "@/lib/firebase";
import AuthButton from "@/components/auth-button";

type Reservation = { id: string; code?: string; name: string; phone?: string; date: string; time: string; partySize: number; status: string; preOrderItems?: { itemId: string; name?: string; quantity: number }[] };
type Order = { id: string; status: string; items: { name: string; price: number; quantity: number }[]; totals: { subtotal: number; total: number } };

function currency(value: number) { return `₱${value.toFixed(2)}`; }
function token() { return auth.currentUser?.getIdToken(); }

export default function PosPage() {
  const [code, setCode] = useState("");
  const [reservation, setReservation] = useState<Reservation>();
  const [order, setOrder] = useState<Order>();
  const [tendered, setTendered] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const total = Number(order?.totals?.total ?? 0);
  const tenderedValue = Number(tendered) || 0;
  const change = Math.round((tenderedValue - total) * 100) / 100;

  const lookup = async () => {
    setBusy(true); setMessage("");
    const bearer = await token();
    const response = await fetch(`/api/v1/codes/lookup?code=${encodeURIComponent(code)}`, { headers: bearer ? { Authorization: `Bearer ${bearer}` } : {} });
    const body = await response.json();
    if (response.ok) { setReservation(body.data); setOrder(undefined); setTendered(""); }
    else setMessage(body.error?.message ?? "Lookup failed");
    setBusy(false);
  };

  const start = async () => {
    if (!reservation || busy) return;
    setBusy(true); setMessage("");
    const bearer = await token();
    const response = await fetch("/api/v1/pos/start", { method: "POST", headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ reservationId: reservation.id }) });
    const body = await response.json();
    if (response.ok) setOrder(body.data);
    else setMessage(body.error?.message ?? "Could not start order");
    setBusy(false);
  };

  const pay = async () => {
    if (!order || busy || tenderedValue < total) return;
    setBusy(true); setMessage("");
    const bearer = await token();
    const response = await fetch("/api/v1/payments/cash", { method: "POST", headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ orderId: order.id, tendered: tenderedValue }) });
    const body = await response.json();
    if (response.ok) setMessage(`Paid ${currency(body.data.total ?? 0)}. Change due ${currency(body.data.change)}.${body.data.points ? ` Points earned: ${body.data.points}.` : ""}`);
    else setMessage(body.error?.message ?? "Payment failed");
    setBusy(false);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 lg:py-14">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">Counter workflow</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-coffee-900">POS</h1>
        </div>
        <AuthButton />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-coffee-900">1 &middot; Look up reservation</h2>
          <p className="mt-1 text-sm text-coffee-700">The customer says their 6-character code out loud, e.g. <span className="font-mono font-bold">K7T4QD</span>.</p>
          <div className="mt-4 flex gap-2">
            <label className="sr-only" htmlFor="pos-code">Reservation code</label>
            <input id="pos-code" value={code} onChange={event => setCode(event.target.value.toUpperCase())} placeholder="ABC234" maxLength={6} autoComplete="off" className="h-14 flex-1 rounded-2xl border border-coffee-100 bg-coffee-50 px-4 font-mono text-lg font-bold tracking-[0.3em] uppercase" />
            <button type="button" onClick={() => void lookup()} disabled={busy || code.length < 6} className="press hit h-14 rounded-2xl bg-coffee-900 px-5 font-bold text-white disabled:opacity-40">Look up</button>
          </div>

          {reservation && (
            <div className="grow-origin mt-5 rounded-2xl bg-coffee-50 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-bold text-coffee-900">{reservation.name} &middot; {reservation.partySize} guests</p>
                  <p className="text-sm text-coffee-700">{reservation.date} at {reservation.time} &middot; {reservation.status}</p>
                </div>
                <span className="rounded-xl bg-coffee-900 px-3 py-1 font-mono text-sm font-bold tracking-[0.2em] text-white">{reservation.code}</span>
              </div>
              {Array.isArray(reservation.preOrderItems) && reservation.preOrderItems.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-coffee-700">
                  {reservation.preOrderItems.map((line, index) => <li key={index}>{line.quantity} &times; {line.name ?? "pre-order item"}</li>)}
                </ul>
              )}
              <button type="button" onClick={() => void start()} disabled={busy} className="press mt-4 w-full rounded-2xl bg-coffee-500 px-4 py-3 font-bold text-white" >Start order</button>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-coffee-900">2 &middot; Take cash</h2>
          {order ? (
            <div className="mt-4">
              <p className="text-sm text-coffee-700">Order <span className="font-semibold">{order.id}</span> &middot; {order.status}</p>
              <ul className="mt-3 divide-y divide-coffee-100 rounded-2xl border border-coffee-100">
                {order.items.map((item, index) => (
                  <li key={index} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="text-coffee-900">{item.quantity} &times; {item.name}</span>
                    <span className="tabular-nums text-coffee-700">{currency(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-coffee-700">Total</dt><dd className="tabular-nums">{currency(total)}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                {Array.from(new Set([Math.ceil(total * 100) / 100, 100, 200, 500, 1000])).map(amount => (
                  <button key={amount} type="button" onClick={() => setTendered(String(amount))} className="press hit rounded-full border border-coffee-200 bg-white px-4 py-2 text-sm font-bold tabular-nums">{currency(amount)}</button>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <label className="sr-only" htmlFor="pos-tendered">Cash tendered</label>
                <input id="pos-tendered" type="number" min="0" step="0.01" inputMode="decimal" value={tendered} onChange={event => setTendered(event.target.value)} placeholder="Amount tendered" className="h-14 flex-1 rounded-2xl border border-coffee-100 bg-coffee-50 px-4 text-base tabular-nums" />
                <button type="button" onClick={() => void pay()} disabled={busy || tenderedValue < total} className="press hit h-14 rounded-2xl bg-green-600 px-5 font-bold text-white disabled:opacity-40">Mark paid</button>
              </div>
              {tenderedValue >= total && total > 0 && <p className="mt-3 text-sm font-semibold text-green-700">Change due: {currency(change)}</p>}
              <p className="mt-3 text-xs text-coffee-500">No tax. Points are awarded from the cash payment.</p>
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-coffee-100 bg-coffee-50 p-5 text-sm text-coffee-700">Start a reservation order, then take cash here.</p>
          )}
        </section>
      </div>

      {message && <p role="status" className="mt-6 rounded-2xl bg-orange-100 px-5 py-4 text-sm font-semibold text-coffee-900">{message}</p>}
    </main>
  );
}
