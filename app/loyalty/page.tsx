// app/loyalty/page.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Confetti, CountUp, Empty, Gate, PageHeader, Spinner, StaggerInView, Item, itemVariant } from "@/components/ui";
import { useAuth, useToast } from "@/components/providers";
import { niceDate } from "@/lib/format";
import { Icon } from "@/components/icon";
import { formatMemberCode } from "@/lib/member-code";
import { weekdayNames } from "@/lib/loyalty";

function rules(p: Program) {
  if (!p.enabled) return "The points program is paused right now.";
  const parts = [`You earn 1 point for every ₱${p.pesosPerPoint} you pay in cash at the counter.`];
  if (p.minSpend > 0) parts.push(`Orders under ₱${p.minSpend} don't earn points.`);
  if (p.bonusDays.length) parts.push(`${p.bonusMultiplier}x points on ${p.bonusDays.map(d => weekdayNames[d]).join(", ")}.`);
  if (p.maxPointsPerOrder > 0) parts.push(`Up to ${p.maxPointsPerOrder} points per order.`);
  return parts.join(" ");
}
const txLabel = (t: Tx) => t.type === "redeem" ? `Redeemed ${t.rewardName ?? "a reward"}` : t.type === "adjust" ? `Adjusted by the cafe${t.reason ? `: ${t.reason}` : ""}` : t.type === "bonus" ? (t.reason ?? "Bonus points") : "Points earned";

type Reward = { id: string; name: string; points: number };
type Tx = { type: string; points: number; balanceAfter: number; rewardName?: string; reason?: string; createdAt?: string };
type Program = { enabled: boolean; pesosPerPoint: number; minSpend: number; bonusDays: number[]; bonusMultiplier: number; maxPointsPerOrder: number };
type Loyalty = { points: number; memberCode: string; pesosPerPoint: number; program: Program; rewards: Reward[]; transactions: Tx[] };

function Ring({ value }: { value: number }) {
  const r = 34, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90" aria-hidden>
      <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="7" />
      <motion.circle cx="40" cy="40" r={r} fill="none" stroke="#fb923c" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.min(1, value)) }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }} />
    </svg>
  );
}

export default function LoyaltyPage() {
  return <Gate title="Sign in to see your points" text="Earn points on every cash order and redeem them for free drinks and pastries."><Inner /></Gate>;
}

function Inner() {
  const { call, user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<Loyalty>();
  const [error, setError] = useState("");
  const [redeeming, setRedeeming] = useState("");
  const [voucher, setVoucher] = useState<{ name: string; left: number; at: string } | null>(null);
  const [fire, setFire] = useState(0);

  const load = useCallback(async () => { try { setData(await call<Loyalty>("/loyalty")); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Could not load your card"); } }, [call]);
  useEffect(() => { void load(); }, [load]);

  async function redeem(r: Reward) {
    setRedeeming(r.id);
    try {
      const res = await call<{ rewardName: string; balanceAfter: number }>("/loyalty/redeem", { method: "POST", body: JSON.stringify({ rewardId: r.id }) });
      setVoucher({ name: res.rewardName, left: res.balanceAfter, at: new Date().toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }) });
      setFire(f => f + 1); await load();
    } catch (e) { toast(e instanceof Error ? e.message : "Could not redeem", "err"); }
    finally { setRedeeming(""); }
  }

  const points = data?.points ?? 0;
  const next = data?.rewards.find(r => r.points > points);
  const prev = [...(data?.rewards ?? [])].reverse().find(r => r.points <= points)?.points ?? 0;
  const pct = next ? (points - prev) / (next.points - prev) : 1;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <Confetti fire={fire} />
      <PageHeader eyebrow="Loyalty card" title={<>Earn, then <span className="text-grad">redeem</span></>}>Every cash order earns points. Spend them on free drinks and pastries.</PageHeader>
      {error && <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error} <button className="underline" onClick={() => void load()}>Retry</button></p>}

      <motion.section initial={{ opacity: 0, y: 30, rotateX: 20 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} style={{ transformPerspective: 1000 }}
        className="relative mt-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-coffee-800 via-coffee-900 to-coffee-950 p-7 text-white shadow-lift sm:p-9">
        <div aria-hidden className="absolute -right-16 -top-16 h-64 w-64 animate-blob bg-ember-500/30 blur-3xl" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(115deg,transparent_40%,rgba(255,255,255,.08)_50%,transparent_60%)] bg-[length:250%_100%] animate-sweep" />
        <div className="relative flex items-start justify-between">
          <div><p className="text-[11px] font-bold uppercase tracking-[0.24em] text-orange-300">The Daily Grind · Member</p><p className="mt-1 text-sm text-coffee-300">{user?.displayName ?? user?.email}</p></div>
          <Icon name="coffee" className="h-8 w-8" />
        </div>
        <div className="relative mt-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-coffee-300">Your balance</p>
            <p className="mt-1 font-display text-7xl font-extrabold tabular-nums">{data ? <CountUp value={points} /> : <Spinner className="h-8 w-8" />}<span className="ml-2 text-2xl font-semibold text-coffee-300">pts</span></p>
          </div>
          {data && <div className="flex items-center gap-4"><div className="relative"><Ring value={pct} /><span className="absolute inset-0 grid place-items-center text-xs font-bold">{Math.round(pct * 100)}%</span></div>
            <p className="max-w-[170px] text-sm text-orange-100">{next ? <>{next.points - points} pts to a <b>{next.name.toLowerCase()}</b></> : data.rewards.length ? "You can afford every reward!" : "No rewards yet"}</p></div>}
        </div>
        {data && <p className="relative mt-6 border-t border-white/10 pt-4 text-xs text-coffee-300">{rules(data.program)}</p>}
      </motion.section>

      {data?.memberCode && (
        <section className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-6" aria-label="Member ID">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-coffee-600">Your member ID</p>
            <p className="mt-1 font-mono text-4xl font-black tracking-[0.25em] sm:text-5xl" aria-label={`Member ID ${data.memberCode.split("").join(" ")}`}>{formatMemberCode(data.memberCode)}</p>
            <p className="mt-2 max-w-md text-sm text-coffee-700">Ordering without a reservation? Tell the cashier this ID and your points go straight to your account.</p>
          </div>
          <button type="button" className="btn-ghost" onClick={async () => { try { await navigator.clipboard.writeText(data.memberCode); toast("Member ID copied", "info"); } catch { /* ignore */ } }}><Icon name="copy" className="h-4 w-4" /> Copy ID</button>
        </section>
      )}

      <section className="mt-8">
        <h2 className="font-display text-2xl font-bold">Rewards</h2>
        <StaggerInView className="mt-4 grid gap-4 sm:grid-cols-2">
          {!data && [0, 1].map(i => <div key={i} className="skeleton h-40" />)}
          {data?.rewards.map(r => {
            const ok = points >= r.points;
            return (
              <Item key={r.id} variants={itemVariant}>
                <div className={`card relative h-full overflow-hidden p-6 ${ok ? "" : "opacity-80"}`}>
                  <div aria-hidden className="absolute -right-5 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-cream" /><div aria-hidden className="absolute -left-5 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-cream" />
                  <div className="flex items-start justify-between gap-3"><h3 className="font-display text-xl font-bold">{r.name}</h3><span className="chip bg-coffee-900 text-white tabular-nums">{r.points} pts</span></div>
                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-coffee-100"><motion.div className="h-full rounded-full bg-gradient-to-r from-ember-400 to-ember-600" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (points / r.points) * 100)}%` }} transition={{ duration: 1, delay: 0.3 }} /></div>
                  <p className="mt-2 text-xs text-coffee-600">{ok ? "Ready to redeem" : `${r.points - points} more points needed`}</p>
                  <button type="button" disabled={!ok || redeeming === r.id} onClick={() => void redeem(r)} className="btn-ember mt-4 w-full">{redeeming === r.id ? <Spinner className="h-4 w-4" /> : ok ? "Redeem now" : <><Icon name="lock" className="h-4 w-4" /> Locked</>}</button>
                </div>
              </Item>
            );
          })}
          {data && !data.rewards.length && <div className="sm:col-span-2"><Empty icon="gift" title="No rewards yet">The owner hasn't added any rewards.</Empty></div>}
        </StaggerInView>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold">Recent activity</h2>
        <div className="mt-4 space-y-2.5">
          {data && !data.transactions.length && <Empty icon="receipt" title="No activity yet">Pay cash at the counter while signed in, and your points show up here.</Empty>}
          {data?.transactions.map((t, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="card flex items-center gap-4 !rounded-2xl p-4">
              <span className={`grid h-11 w-11 place-items-center rounded-full text-lg ${t.points < 0 ? "bg-red-50" : "bg-green-50"}`}><Icon name={t.type === "redeem" ? "gift" : t.type === "adjust" || t.type === "bonus" ? "sparkles" : "coffee"} className="h-5 w-5" /></span>
              <div className="flex-1"><p className="font-bold">{txLabel(t)}</p><p className="text-xs text-coffee-500">{niceDate(t.createdAt)}</p></div>
              <div className="text-right"><p className={`font-display text-lg font-bold tabular-nums ${t.points < 0 ? "text-red-600" : "text-green-700"}`}>{t.points > 0 ? "+" : ""}{t.points}</p><p className="text-xs text-coffee-500">{t.balanceAfter} left</p></div>
            </motion.div>
          ))}
        </div>
      </section>

      <AnimatePresence>
        {voucher && (
          <motion.div className="fixed inset-0 z-[66] grid place-items-center bg-coffee-950/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Reward redeemed">
            <motion.div initial={{ scale: 0.7, rotate: -4, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="w-full max-w-sm rounded-[2rem] bg-white p-8 text-center shadow-lift">
              <Icon name="gift" className="mx-auto h-14 w-14 text-ember-600" />
              <h2 className="mt-3 font-display text-3xl font-bold">{voucher.name}</h2>
              <p className="mt-2 text-sm text-coffee-700">Show this screen to the staff at the counter.</p>
              <p className="mt-4 rounded-2xl bg-coffee-50 py-3 text-xs font-semibold text-coffee-600">Redeemed {voucher.at}<br />{voucher.left} points left</p>
              <button type="button" className="btn-primary mt-6 w-full" onClick={() => setVoucher(null)}>Done</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
