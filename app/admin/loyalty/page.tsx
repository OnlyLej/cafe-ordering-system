// app/admin/loyalty/page.tsx
"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { computePoints, DEFAULT_PROGRAM, weekdayNames, type Program } from "@/lib/loyalty";
import { formatMemberCode, normalizeMemberCode } from "@/lib/member-code";
import { niceDate, peso } from "@/lib/format";

type Reward = { id: string; name: string; points: number; active: boolean };
type Tx = { type: string; points: number; balanceAfter: number; reason?: string; rewardName?: string; createdAt?: string };
type MemberView = { memberCode: string; name: string; points: number; history: Tx[] };

export default function AdminLoyaltyPage() { return <Gate need="admin" title="Owner access only"><Loyalty /></Gate>; }

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block text-sm font-bold">{label}{hint && <span className="ml-1 font-normal text-coffee-500">{hint}</span>}{children}</label>;
}

function Loyalty() {
  const { call } = useAuth();
  const toast = useToast();
  const [program, setProgram] = useState<Program>();
  const [saving, setSaving] = useState(false);
  const [rewards, setRewards] = useState<Reward[]>();
  const [draft, setDraft] = useState({ name: "", points: "" });
  const [editing, setEditing] = useState<{ id: string; name: string; points: string } | null>(null);
  const [lookup, setLookup] = useState("");
  const [member, setMember] = useState<MemberView | null>(null);
  const [finding, setFinding] = useState(false);
  const [adjust, setAdjust] = useState({ points: "", reason: "" });
  const [adjusting, setAdjusting] = useState(false);

  const loadRewards = useCallback(async () => { try { setRewards(await call<Reward[]>("/admin/loyalty/rewards")); } catch (e) { setRewards([]); toast(e instanceof Error ? e.message : "Could not load rewards", "err"); } }, [call, toast]);
  useEffect(() => {
    call<Program>("/admin/loyalty/program").then(setProgram).catch(e => { setProgram(DEFAULT_PROGRAM); toast(e instanceof Error ? e.message : "Could not load the program", "err"); });
    void loadRewards();
  }, [call, toast, loadRewards]);

  async function saveProgram(e: FormEvent) {
    e.preventDefault(); if (!program) return; setSaving(true);
    try { setProgram(await call<Program>("/admin/loyalty/program", { method: "PUT", body: JSON.stringify(program) })); toast("Points program saved"); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not save", "err"); }
    finally { setSaving(false); }
  }
  const setP = <K extends keyof Program>(k: K, v: Program[K]) => setProgram(p => p && { ...p, [k]: v });
  const toggleDay = (d: number) => program && setP("bonusDays", program.bonusDays.includes(d) ? program.bonusDays.filter(x => x !== d) : [...program.bonusDays, d].sort());

  async function addReward(e: FormEvent) {
    e.preventDefault();
    try { await call("/admin/loyalty/rewards", { method: "POST", body: JSON.stringify({ name: draft.name.trim(), points: Math.floor(Number(draft.points)), active: true }) }); setDraft({ name: "", points: "" }); await loadRewards(); toast("Reward added"); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not add the reward", "err"); }
  }
  async function patchReward(id: string, body: Partial<Reward>) {
    try { await call(`/admin/loyalty/rewards/${id}`, { method: "PATCH", body: JSON.stringify(body) }); await loadRewards(); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not update the reward", "err"); }
  }
  async function removeReward(r: Reward) {
    if (!confirm(`Delete "${r.name}"? Customers keep their past redemptions in their history.`)) return;
    try { await call(`/admin/loyalty/rewards/${r.id}`, { method: "DELETE" }); await loadRewards(); toast("Reward deleted", "info"); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not delete the reward", "err"); }
  }

  async function findMember(raw: string) {
    const code = normalizeMemberCode(raw); setLookup(code);
    if (code.length !== 6) { setMember(null); return; }
    setFinding(true);
    try { setMember(await call<MemberView>(`/admin/loyalty/member?code=${code}`)); }
    catch (err) { setMember(null); toast(err instanceof Error ? err.message : "Member not found", "err"); }
    finally { setFinding(false); }
  }
  async function adjustPoints(e: FormEvent) {
    e.preventDefault(); if (!member) return; setAdjusting(true);
    try {
      await call("/admin/loyalty/adjust", { method: "POST", body: JSON.stringify({ memberCode: member.memberCode, points: Math.trunc(Number(adjust.points)), reason: adjust.reason.trim() }) });
      setAdjust({ points: "", reason: "" }); await findMember(member.memberCode); toast("Points updated");
    } catch (err) { toast(err instanceof Error ? err.message : "Could not adjust the points", "err"); }
    finally { setAdjusting(false); }
  }

  const sample = program ? [100, 250, 500].map(total => ({ total, points: computePoints(total, program) })) : [];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Owner settings" title={<>Loyalty <span className="text-grad">program</span></>}>Set how points are earned, what rewards cost, and fix a member's balance. Changes apply from the next payment.</PageHeader>

      <form onSubmit={saveProgram} className="card mt-8 p-4 sm:p-6" aria-label="Points rules">
        <h2 className="font-display text-2xl font-bold">How points are earned</h2>
        {!program ? <div className="skeleton mt-4 h-40" /> : (
          <>
            <label className="mt-4 flex items-center gap-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={program.enabled} onChange={e => setP("enabled", e.target.checked)} />Points program is on</label>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Pesos per point" hint="(spend this much, earn 1 point)"><input className="input mt-1.5 tabular-nums" type="number" min="1" step="1" inputMode="numeric" value={program.pesosPerPoint} onChange={e => setP("pesosPerPoint", Number(e.target.value))} /></Field>
              <Field label="Minimum order" hint="(peso, 0 = none)"><input className="input mt-1.5 tabular-nums" type="number" min="0" step="1" inputMode="numeric" value={program.minSpend} onChange={e => setP("minSpend", Number(e.target.value))} /></Field>
              <Field label="Rounding"><select className="input mt-1.5" value={program.rounding} onChange={e => setP("rounding", e.target.value as Program["rounding"])}><option value="floor">Round down (₱25 at ₱10 = 2 pts)</option><option value="round">Round to nearest (₱25 at ₱10 = 3 pts)</option></select></Field>
              <Field label="Most points per order" hint="(0 = no limit)"><input className="input mt-1.5 tabular-nums" type="number" min="0" step="1" inputMode="numeric" value={program.maxPointsPerOrder} onChange={e => setP("maxPointsPerOrder", Number(e.target.value))} /></Field>
              <Field label="Welcome bonus" hint="(points for new members)"><input className="input mt-1.5 tabular-nums" type="number" min="0" step="1" inputMode="numeric" value={program.welcomeBonus} onChange={e => setP("welcomeBonus", Number(e.target.value))} /></Field>
              <Field label="Bonus multiplier" hint="(on bonus days)"><input className="input mt-1.5 tabular-nums" type="number" min="1" max="10" step="0.5" inputMode="decimal" value={program.bonusMultiplier} onChange={e => setP("bonusMultiplier", Number(e.target.value))} /></Field>
            </div>
            <fieldset className="mt-5">
              <legend className="text-sm font-bold">Bonus days <span className="font-normal text-coffee-500">(cafe time)</span></legend>
              <div className="mt-2 flex flex-wrap gap-2">{weekdayNames.map((d, i) => <button key={d} type="button" aria-pressed={program.bonusDays.includes(i)} onClick={() => toggleDay(i)} className={`min-h-11 min-w-14 rounded-full px-4 text-sm font-bold transition ${program.bonusDays.includes(i) ? "bg-coffee-900 text-white" : "bg-coffee-100 text-coffee-700 hover:bg-coffee-200"}`}>{d}</button>)}</div>
            </fieldset>
            <div className="mt-5 rounded-2xl bg-coffee-50 p-4 text-sm" aria-live="polite">
              <p className="font-bold">What a customer earns today</p>
              <p className="mt-1 text-coffee-700">{sample.map(s => `${peso(s.total)} → ${s.points} pts`).join("   ·   ")}</p>
            </div>
            <button className="btn-ember mt-5" type="submit" disabled={saving}>{saving ? <Spinner className="h-4 w-4" /> : "Save points program"}</button>
          </>
        )}
      </form>

      <section className="card mt-6 p-4 sm:p-6" aria-label="Rewards">
        <h2 className="font-display text-2xl font-bold">Rewards</h2>
        <p className="mt-1 text-sm text-coffee-600">What customers can redeem. Hide a reward to pause it without losing it.</p>
        <div className="mt-4 space-y-2.5">
          {!rewards && <div className="skeleton h-16" />}
          {rewards && !rewards.length && <Empty icon="gift" title="No rewards yet">Add the first one below.</Empty>}
          <AnimatePresence initial={false}>
            {rewards?.map(r => (
              <motion.div key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`flex flex-wrap items-center gap-3 rounded-2xl border border-coffee-100 p-3 ${r.active ? "bg-white" : "bg-coffee-50 opacity-75"}`}>
                {editing?.id === r.id ? (
                  <form className="flex flex-1 flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); void patchReward(r.id, { name: editing.name.trim(), points: Math.floor(Number(editing.points)) }).then(() => setEditing(null)); }}>
                    <input aria-label="Reward name" className="input !h-11 min-w-40 flex-1" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
                    <input aria-label="Points" className="input !h-11 w-28 tabular-nums" type="number" min="1" inputMode="numeric" value={editing.points} onChange={e => setEditing({ ...editing, points: e.target.value })} />
                    <button type="submit" className="btn-primary btn-sm">Save</button><button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1"><p className="truncate font-bold">{r.name}</p><p className="text-sm text-coffee-600 tabular-nums">{r.points} points</p></div>
                    <button type="button" aria-pressed={r.active} onClick={() => void patchReward(r.id, { active: !r.active })} className={`chip min-h-9 ${r.active ? "bg-green-100 text-green-800" : "bg-coffee-200 text-coffee-700"}`}>{r.active ? "Visible" : "Hidden"}</button>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing({ id: r.id, name: r.name, points: String(r.points) })}>Edit</button>
                    <button type="button" aria-label={`Delete ${r.name}`} className="grid h-10 w-10 place-items-center rounded-full border border-coffee-200 hover:border-red-400 hover:text-red-600" onClick={() => void removeReward(r)}><Icon name="trash" className="h-4 w-4" /></button>
                  </>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <form onSubmit={addReward} className="mt-4 flex flex-wrap gap-2">
          <input aria-label="New reward name" required maxLength={80} className="input !h-12 min-w-44 flex-1" placeholder="e.g. Free iced coffee" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
          <input aria-label="Points needed" required className="input !h-12 w-32 tabular-nums" type="number" min="1" inputMode="numeric" placeholder="Points" value={draft.points} onChange={e => setDraft({ ...draft, points: e.target.value })} />
          <button className="btn-primary" type="submit"><Icon name="plus" className="h-4 w-4" /> Add reward</button>
        </form>
      </section>

      <section className="card mt-6 p-4 sm:p-6" aria-label="Member tools">
        <h2 className="font-display text-2xl font-bold">Member lookup</h2>
        <p className="mt-1 text-sm text-coffee-600">Type a member ID to see their balance and fix points by hand, for example after a mistake at the counter.</p>
        <div className="relative mt-4 max-w-xs"><input aria-label="Member ID" className="input !h-14 text-center font-mono !text-2xl font-black uppercase tracking-[0.3em]" placeholder="K7T 4QD" autoComplete="off" spellCheck={false} value={lookup} onChange={e => void findMember(e.target.value)} />{finding && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-ember-600"><Spinner className="h-4 w-4" /></span>}</div>
        {member && (
          <div className="mt-5 rounded-2xl bg-coffee-50 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="font-display text-xl font-bold">{member.name}</p><p className="font-mono text-sm text-coffee-600">{formatMemberCode(member.memberCode)}</p></div><p className="font-display text-4xl font-extrabold tabular-nums">{member.points}<span className="ml-1 text-base font-semibold text-coffee-600">pts</span></p></div>
            <form onSubmit={adjustPoints} className="mt-4 flex flex-wrap gap-2">
              <input aria-label="Points to add or remove" required className="input !h-12 w-36 tabular-nums" type="number" step="1" inputMode="numeric" placeholder="+50 or -20" value={adjust.points} onChange={e => setAdjust({ ...adjust, points: e.target.value })} />
              <input aria-label="Reason" required minLength={3} maxLength={120} className="input !h-12 min-w-44 flex-1" placeholder="Reason (saved in their history)" value={adjust.reason} onChange={e => setAdjust({ ...adjust, reason: e.target.value })} />
              <button className="btn-primary" type="submit" disabled={adjusting}>{adjusting ? <Spinner className="h-4 w-4" /> : "Apply"}</button>
            </form>
            <ul className="mt-4 divide-y divide-coffee-200 text-sm">
              {member.history.length === 0 && <li className="py-2 text-coffee-600">No activity yet.</li>}
              {member.history.map((t, i) => <li key={i} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 truncate">{t.type === "redeem" ? `Redeemed ${t.rewardName ?? "a reward"}` : t.type === "adjust" ? `Adjusted: ${t.reason ?? ""}` : t.type === "bonus" ? (t.reason ?? "Bonus") : "Earned on an order"} <span className="text-coffee-500">· {niceDate(t.createdAt)}</span></span><span className={`font-bold tabular-nums ${t.points < 0 ? "text-red-600" : "text-green-700"}`}>{t.points > 0 ? "+" : ""}{t.points}</span></li>)}
            </ul>
          </div>
        )}
      </section>
    </main>
  );
}
