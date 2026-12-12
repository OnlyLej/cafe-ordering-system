// app/admin/settings/page.tsx
"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import type { General } from "@/lib/general";

type Member = { uid: string; email: string; name: string; role: string };

export default function AdminSettingsPage() { return <Gate need="admin" title="Owner access only"><Settings /></Gate>; }

function Settings() {
  const { call, user } = useAuth();
  const toast = useToast();
  const [g, setG] = useState<General>();
  const [saving, setSaving] = useState(false);
  const [team, setTeam] = useState<Member[]>();
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);

  const loadTeam = useCallback(async () => { try { setTeam(await call<Member[]>("/admin/team")); } catch (e) { setTeam([]); toast(e instanceof Error ? e.message : "Could not load the team", "err"); } }, [call, toast]);
  useEffect(() => {
    call<General>("/admin/settings").then(setG).catch(e => toast(e instanceof Error ? e.message : "Could not load settings", "err"));
    void loadTeam();
  }, [call, toast, loadTeam]);

  async function save(e: FormEvent) {
    e.preventDefault(); if (!g) return; setSaving(true);
    try { setG(await call<General>("/admin/settings", { method: "PUT", body: JSON.stringify(g) })); toast("Settings saved"); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not save", "err"); }
    finally { setSaving(false); }
  }
  const set = <K extends keyof General>(k: K, v: General[K]) => setG(s => s && { ...s, [k]: v });

  async function setRole(address: string, role: "staff" | "customer") {
    setAdding(true);
    try { await call("/admin/team", { method: "POST", body: JSON.stringify({ email: address, role }) }); setEmail(""); await loadTeam(); toast(role === "staff" ? "Staff added. They need to sign in again." : "Staff access removed", role === "staff" ? "ok" : "info"); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not change access", "err"); }
    finally { setAdding(false); }
  }

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 lg:py-14">
      <PageHeader eyebrow="Owner settings" title={<>Cafe <span className="text-grad">settings</span></>}>The basics that run the cafe. Changes show up on the site within a minute.</PageHeader>

      <form onSubmit={save} className="card mt-8 p-6" aria-label="Cafe settings">
        {!g ? <div className="skeleton h-64" /> : (
          <>
            <h2 className="font-display text-2xl font-bold">Cafe</h2>
            <label className="mt-4 block text-sm font-bold">Cafe name<input className="input mt-1.5" maxLength={60} required value={g.cafeName} onChange={e => set("cafeName", e.target.value)} /></label>

            <h3 className="mt-7 flex items-center gap-2 font-sans text-sm font-extrabold uppercase tracking-wider text-coffee-700"><Icon name="bell" className="h-4 w-4" />Announcement banner</h3>
            <label className="mt-3 flex items-center gap-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={g.announcement.enabled} onChange={e => set("announcement", { ...g.announcement, enabled: e.target.checked })} />Show a banner at the top of every page</label>
            <label className="mt-3 block text-sm font-bold">Message<textarea className="input mt-1.5 !h-auto min-h-24" maxLength={200} placeholder="e.g. Closed this Sunday for a private event." value={g.announcement.text} onChange={e => set("announcement", { ...g.announcement, text: e.target.value })} /></label>
            <p className="mt-1 text-xs text-coffee-600">{g.announcement.text.length}/200. The banner only appears when this is on and has a message.</p>

            <h3 className="mt-7 flex items-center gap-2 font-sans text-sm font-extrabold uppercase tracking-wider text-coffee-700"><Icon name="calendar" className="h-4 w-4" />Reservations</h3>
            <label className="mt-3 flex items-center gap-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={g.reservationsOpen} onChange={e => set("reservationsOpen", e.target.checked)} />Accept online reservations</label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-bold">Seats per time slot<input className="input mt-1.5 tabular-nums" type="number" min="1" max="500" inputMode="numeric" value={g.seatsPerSlot} onChange={e => set("seatsPerSlot", Number(e.target.value))} /></label>
              <label className="block text-sm font-bold">Book at least this far ahead <span className="font-normal text-coffee-500">(minutes)</span><input className="input mt-1.5 tabular-nums" type="number" min="0" max="1440" inputMode="numeric" value={g.minLeadMinutes} onChange={e => set("minLeadMinutes", Number(e.target.value))} /></label>
            </div>
            <button className="btn-ember mt-6" type="submit" disabled={saving}>{saving ? <Spinner className="h-4 w-4" /> : "Save settings"}</button>
          </>
        )}
      </form>

      <section className="card mt-6 p-6" aria-label="Team">
        <h2 className="font-display text-2xl font-bold">Team</h2>
        <p className="mt-1 text-sm text-coffee-600">Staff can use the POS, kitchen board and speaker. Only owners see settings, analytics and loyalty.</p>
        <ul className="mt-4 divide-y divide-coffee-100">
          {!team && <li className="py-3"><div className="skeleton h-10" /></li>}
          {team?.map(m => (
            <li key={m.uid} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><p className="truncate font-bold">{m.name || m.email}</p><p className="truncate text-sm text-coffee-600">{m.email}</p></div>
              <span className={`chip capitalize ${m.role === "admin" ? "bg-coffee-900 text-white" : "bg-blue-100 text-blue-800"}`}>{m.role === "admin" ? "Owner" : "Staff"}</span>
              {m.role === "staff" && <button type="button" disabled={adding} className="btn-ghost btn-sm !text-red-600" onClick={() => confirm(`Remove staff access for ${m.email}?`) && void setRole(m.email, "customer")}>Remove</button>}
              {m.email === user?.email && m.role === "admin" && <span className="text-xs text-coffee-500">You</span>}
            </li>
          ))}
        </ul>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void setRole(email.trim(), "staff"); }}>
          <input aria-label="Email of the new staff member" required type="email" className="input !h-12 min-w-56 flex-1" placeholder="Google account email" value={email} onChange={e => setEmail(e.target.value)} />
          <button className="btn-primary" type="submit" disabled={adding}>{adding ? <Spinner className="h-4 w-4" /> : <><Icon name="plus" className="h-4 w-4" /> Add staff</>}</button>
        </form>
        <p className="mt-2 text-xs text-coffee-600">They must have signed in to the site once with that Google account, and sign in again after you add them.</p>
      </section>
    </main>
  );
}
