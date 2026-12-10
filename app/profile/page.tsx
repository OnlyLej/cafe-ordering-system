"use client";

import { useEffect, useState } from "react";
import AuthButton from "@/components/auth-button";
import { auth } from "@/lib/firebase";

type Order = { id: string; status: string; paymentStatus: string; createdAt?: string; totals?: { total?: number }; items?: { name: string; quantity: number }[] };

function currency(value: number) { return `₱${value.toFixed(2)}`; }

export default function ProfilePage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [reservations, setReservations] = useState<{ id: string; date: string; time: string; code?: string; status: string }[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = async () => {
    const response = await fetch("/api/v1/orders", { headers: { Authorization: `Bearer ${await auth.currentUser!.getIdToken()}` } });
    const result = await response.json();
    if (response.ok) setOrders(result.data ?? []);
    const resResponse = await fetch("/api/v1/reservations", { headers: { Authorization: `Bearer ${await auth.currentUser!.getIdToken()}` } });
    const resResult = await resResponse.json();
    if (resResponse.ok) setReservations(resResult.data ?? []);
  };

  useEffect(() => auth.onAuthStateChanged(async user => {
    setSignedIn(Boolean(user));
    setLoading(false);
    if (!user) { setOrders([]); setReservations([]); return; }
    setRole(String((await user.getIdTokenResult()).claims.role ?? "customer"));
    try {
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load your history");
    }
  }), []);

  if (!signedIn || loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12">
        <div className="flex items-center justify-between">
          <h1 className="text-4xl font-bold">Your account</h1>
          <AuthButton />
        </div>
        <section className="mt-8 rounded-3xl border border-coffee-100 bg-white p-8 shadow-sm">
          {loading ? <p className="text-sm text-coffee-700">Loading your history…</p> : <div><h2 className="text-lg font-bold">Sign in to see your orders and reservations</h2><p className="mt-2 text-sm text-coffee-700">Your history is private and only visible after signing in with Google.</p></div>}
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 lg:py-14">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">{role || "customer"}</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight">Your account</h1>
        </div>
        <AuthButton />
      </div>

      {(role === "staff" || role === "admin") && (
        <section className="mt-8 rounded-3xl border border-coffee-100 bg-coffee-900 p-6 text-white shadow-sm">
          <h2 className="text-lg font-bold">Staff shortcuts</h2>
          <div className="mt-3 flex gap-3">
            <a href="/pos" className="rounded-2xl bg-white px-4 py-2 text-sm font-bold text-coffee-900 transition hover:bg-orange-100">Open POS</a>
            <a href="/admin" className="rounded-2xl border border-white/30 px-4 py-2 text-sm font-bold transition hover:bg-white/10">Admin panel</a>
          </div>
        </section>
      )}

      {message && <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p>}

      <section className="mt-8 rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-coffee-900">Loyalty card</h2>
        <p className="mt-1 text-sm text-coffee-700">Earn points on paid orders and redeem rewards at the counter.</p>
        <a href="/loyalty" className="mt-3 inline-block rounded-xl bg-coffee-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-coffee-500">Open loyalty card</a>
      </section>

      <section className="mt-6 rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-coffee-900">Reservation codes</h2>
        <p className="mt-1 text-sm text-coffee-700">Say one of these codes to the counter when you arrive.</p>
        <div className="mt-4 space-y-2">
          {reservations.length === 0 && <p className="rounded-2xl border border-dashed border-coffee-100 bg-coffee-50 p-5 text-sm text-coffee-700">No reservations yet.</p>}
          {reservations.map(item => (
            <div key={item.id} className="flex items-center justify-between rounded-2xl border border-coffee-100 bg-coffee-50/50 p-4">
              <div className="text-sm"><span className="font-semibold text-coffee-900">{item.date} · {item.time}</span><p className="text-coffee-700">{item.status}</p></div>
              <span className="rounded-xl bg-coffee-900 px-3 py-1 font-mono text-sm font-bold tracking-[0.2em] text-white">{item.code}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-coffee-900">Order history</h2>
        <div className="mt-4 space-y-3">
          {orders.length === 0 && <p className="rounded-2xl border border-dashed border-coffee-100 bg-coffee-50 p-5 text-sm text-coffee-700">No orders yet. Reserve a table or ask staff to start an order.</p>}
          {orders.map(order => (
            <article key={order.id} className="rounded-2xl border border-coffee-100 p-4 transition hover:border-coffee-300">
              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold text-coffee-900">Order {order.id.slice(0, 8)}</span>
                <span className="tabular-nums font-bold">{currency(Number(order.totals?.total ?? 0))}</span>
              </div>
              <p className="mt-1 text-sm text-coffee-700">{order.status} · {order.paymentStatus}{order.createdAt ? ` · ${new Date(order.createdAt).toLocaleDateString()}` : ""}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}