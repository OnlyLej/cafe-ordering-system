"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { auth } from "@/lib/firebase";
import AuthButton from "@/components/auth-button";

type Reward = { id: string; name: string; points: number; active: boolean };
type Transaction = { type: string; points: number; balanceAfter: number; rewardName?: string; createdAt?: unknown };
type Loyalty = { uid: string; points: number; pointsPerPeso: number; rewards: Reward[]; transactions: Transaction[] };

function currency(value: number) { return `₱${value.toFixed(2)}`; }

function timeOf(value: unknown) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}

export default function LoyaltyPage() {
  const [data, setData] = useState<Loyalty>();
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState("");
  const [redeeming, setRedeeming] = useState("");
  const previousPoints = useRef(0);

  const load = useCallback(async () => {
    const bearer = await auth.currentUser?.getIdToken();
    if (!bearer) return;
    const response = await fetch("/api/v1/loyalty", { headers: { Authorization: `Bearer ${bearer}` } });
    const body = await response.json();
    if (response.ok) setData(body.data as Loyalty);
    else setMessage(body.error?.message ?? "Could not load your loyalty card");
  }, []);

  useEffect(() => auth.onAuthStateChanged(user => {
    setSignedIn(Boolean(user));
    if (user) void load();
  }), [load]);

  const redeem = async (reward: Reward) => {
    setRedeeming(reward.id); setMessage("");
    const bearer = await auth.currentUser?.getIdToken();
    const response = await fetch("/api/v1/loyalty/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: JSON.stringify({ rewardId: reward.id }),
    });
    const body = await response.json();
    if (response.ok) { setMessage(`${body.data?.rewardName ?? "Reward"} redeemed. ${body.data?.balanceAfter ?? 0} points left.`); void load(); }
    else setMessage(body.error?.message ?? "Could not redeem that reward");
    setRedeeming("");
  };

  if (!signedIn) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12">
        <div className="flex items-center justify-between">
          <h1 className="text-4xl font-bold">Loyalty card</h1>
          <AuthButton />
        </div>
        <section className="enter mt-8 rounded-3xl border border-coffee-100 bg-white p-8 shadow-sm">
          <h2 className="text-lg font-bold">Sign in to see your points</h2>
          <p className="mt-2 text-sm text-coffee-700">Earn points on every cash order and redeem them for free drinks.</p>
        </section>
      </main>
    );
  }

  const points = data?.points ?? 0;
  const changed = points !== previousPoints.current;
  useEffect(() => { previousPoints.current = points; }, [points]);
  const nextReward = data?.rewards.find(reward => reward.active && reward.points > points);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 lg:py-14">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">Loyalty card</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight">Earn, then redeem</h1>
        </div>
        <AuthButton />
      </div>

      {message && <p role="status" className="mt-6 rounded-xl bg-orange-100 px-4 py-3 text-sm font-semibold text-coffee-900">{message}</p>}

      <section className="mt-8 rounded-3xl bg-coffee-900 p-8 text-white shadow-md">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-200">Your balance</p>
            <p className="mt-2 text-6xl font-black tabular-nums"><span className="roll" data-changed={String(changed)}>{points}</span><span className="ml-2 text-xl font-semibold text-coffee-300">pts</span></p>
          </div>
          <p className="text-sm text-coffee-300">{data ? `≈ ${currency(points / Math.max(data.pointsPerPeso, 1))} in value` : "Loading…"}</p>
        </div>
        {nextReward && <p className="mt-6 text-sm text-orange-200">You are {nextReward.points - points} points short of a free {nextReward.name.toLowerCase()}.</p>}
      </section>

      <section className="mt-8 rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-coffee-900">Rewards</h2>
        <p className="mt-1 text-sm text-coffee-700">Redeem points at the counter; show this page when you pay.</p>
        <div className="stagger mt-4 grid gap-4 sm:grid-cols-2">
          {(data?.rewards ?? []).map(reward => {
            const affordable = points >= reward.points && reward.active;
            return (
              <article key={reward.id} className={`rounded-2xl border p-5 ${reward.active ? "border-coffee-100 bg-coffee-50/50" : "border-dashed border-coffee-100 bg-white opacity-60"}`}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold text-coffee-900">{reward.name}</h3>
                  <span className="shrink-0 rounded-full bg-coffee-900 px-3 py-1 text-xs font-bold tabular-nums text-white">{reward.points} pts</span>
                </div>
                <p className="mt-2 text-xs text-coffee-500">{reward.active ? (affordable ? "Ready to redeem" : "Not enough points yet") : "Currently unavailable"}</p>
                <button type="button" disabled={!affordable || redeeming === reward.id} onClick={() => void redeem(reward)} className="press mt-4 w-full rounded-xl bg-coffee-700 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">{redeeming === reward.id ? "Redeeming…" : "Redeem"}</button>
              </article>
            );
          })}
          {data && data.rewards.length === 0 && <p className="rounded-2xl border border-dashed border-coffee-100 bg-coffee-50 p-5 text-sm text-coffee-700 sm:col-span-2">No rewards configured yet.</p>}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-coffee-900">Recent activity</h2>
        <div className="mt-4 space-y-2">
          {(data?.transactions ?? []).length === 0 && <p className="rounded-2xl border border-dashed border-coffee-100 bg-coffee-50 p-5 text-sm text-coffee-700">Earn points by paying cash at the counter, then see your ledger here.</p>}
          {(data?.transactions ?? []).map((item, index) => (
            <div key={index} className="flex items-center justify-between rounded-2xl border border-coffee-100 bg-coffee-50/50 p-4 text-sm">
              <div>
                <p className="font-semibold text-coffee-900">{item.type === "redeem" ? (item.rewardName ? `Redeemed ${item.rewardName}` : "Reward redeemed") : "Points earned"}</p>
                <p className="text-xs text-coffee-500">{timeOf(item.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className={`font-bold tabular-nums ${item.points < 0 ? "text-red-600" : "text-green-700"}`}>{item.points > 0 ? "+" : ""}{item.points}</p>
                <p className="text-xs text-coffee-500">{item.balanceAfter} left</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
