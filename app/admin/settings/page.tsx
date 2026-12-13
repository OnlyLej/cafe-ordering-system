// app/admin/settings/page.tsx
"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { Switch, NumberField } from "@/components/switch";
import DatePicker from "@/components/date-picker";
import { DAY_NAMES } from "@/lib/hours";
import { todayManila } from "@/lib/time";
import { niceDate } from "@/lib/format";
import type { General } from "@/lib/general";

type Member = { uid: string; email: string; name: string; role: string };

function Section({ icon, title, children, hint }: { icon: Parameters<typeof Icon>[0]["name"]; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} className="card p-4 sm:p-6">
      <h2 className="flex items-center gap-2.5 font-display text-xl font-bold sm:text-2xl"><span className="grid h-9 w-9 place-items-center rounded-xl bg-coffee-900 text-orange-100"><Icon name={icon} className="h-5 w-5" /></span>{title}</h2>
      {hint && <p className="mt-1 text-sm text-coffee-600">{hint}</p>}
      <div className="mt-4">{children}</div>
    </motion.section>
    );
}

export default function AdminSettingsPage() { return <Gate need="admin" title="Owner access only"><Settings /></Gate>; }

function Settings() {
  const { call, user } = useAuth();
  const toast = useToast();
  const [g, setG] = useState<General>();
  const [saving, setSaving] = useState(false);
  const [team, setTeam] = useState<Member[]>();
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [offDate, setOffDate] = useState("");
  const [offEnd, setOffEnd] = useState("");
  const [offReason, setOffReason] = useState("");
  const [cleaning, setCleaning] = useState(false);
  const [last, setLast] = useState<{ lastRunAt: number | null; lastResult: Record<string, number> | null }>();

  const loadTeam = useCallback(async () => { try { setTeam(await call<Member[]>("/admin/team")); } catch (e) { setTeam([]); toast(e instanceof Error ? e.message : "Could not load the team", "err"); } }, [call, toast]);
  useEffect(() => {
    call<General>("/admin/settings").then(setG).catch(e => toast(e instanceof Error ? e.message : "Could not load settings", "err"));
    void loadTeam();
    call<{ lastRunAt: number | null; lastResult: Record<string, number> | null }>("/admin/maintenance").then(setLast).catch(() => {});
  }, [call, toast, loadTeam]);

  async function save(e: FormEvent) {
    e.preventDefault(); if (!g) return; setSaving(true);
    try { setG(await call<General>("/admin/settings", { method: "PUT", body: JSON.stringify(g) })); toast("Settings saved"); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not save", "err"); }
    finally { setSaving(false); }
  }
  const set = <K extends keyof General>(k: K, v: General[K]) => setG(s => s && { ...s, [k]: v });

  const setIn = <K extends "features" | "pos" | "retention" | "customerScreen" | "announcement">(k: K, patch: Partial<General[K]>) => setG(s => s && { ...s, [k]: { ...s[k], ...patch } });
  const setDay = (i: number, patch: Partial<General["hours"][number]>) => setG(s => s && { ...s, hours: s.hours.map((d, j) => (j === i ? { ...d, ...patch } : d)) });
  function addOff() {
    if (!offDate) { toast("Pick the first day you are closed", "err"); return; }
    setG(s => s && { ...s, daysOff: [...s.daysOff, { id: `${offDate}-${Date.now()}`, date: offDate, ...(offEnd && offEnd > offDate ? { endDate: offEnd } : {}), ...(offReason.trim() ? { reason: offReason.trim() } : {}) }].sort((a, b) => a.date.localeCompare(b.date)) });
    setOffDate(""); setOffEnd(""); setOffReason("");
  }
  async function cleanNow() {
    if (!confirm("Delete old reservations, compact old orders and clear finished songs now, using the retention rules below?")) return;
    setCleaning(true);
    try { const r = await call<Record<string, number>>("/admin/maintenance", { method: "POST" }); setLast({ lastRunAt: Date.now(), lastResult: r }); toast("Cleanup finished"); }
    catch (err) { toast(err instanceof Error ? err.message : "Cleanup failed", "err"); }
    finally { setCleaning(false); }
  }

  async function setRole(address: string, role: "staff" | "customer") {
    setAdding(true);
    try { await call("/admin/team", { method: "POST", body: JSON.stringify({ email: address, role }) }); setEmail(""); await loadTeam(); toast(role === "staff" ? "Staff added. They need to sign in again." : "Staff access removed", role === "staff" ? "ok" : "info"); }
    catch (err) { toast(err instanceof Error ? err.message : "Could not change access", "err"); }
    finally { setAdding(false); }
  }

  const text = (label: string, key: "cafeName" | "tagline" | "address" | "phone", max: number) => g && <label className="block text-sm font-bold">{label}<input className="input mt-1.5" maxLength={max} value={g[key]} onChange={e => set(key, e.target.value)} /></label>;
  const today = todayManila();
  const farEnd = `${Number(today.slice(0, 4)) + 2}-12-31`;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Owner settings" title={<>Cafe <span className="text-grad">settings</span></>}>Opening hours, days off, features and rules. Changes show up on the site within a minute.</PageHeader>

      {!g ? <div className="skeleton mt-8 h-64" /> : (
        <form onSubmit={save} className="mt-8 space-y-5" aria-label="Cafe settings">
          <Section icon="coffee" title="Cafe details" hint="Shown in the footer, on receipts and in the browser tab.">
            <div className="grid gap-4 sm:grid-cols-2">{text("Cafe name", "cafeName", 60)}{text("Phone", "phone", 40)}</div>
            <div className="mt-4 grid gap-4">{text("Tagline", "tagline", 120)}{text("Address", "address", 160)}</div>
            <div className="mt-5 border-t border-coffee-100 pt-3">
              <Switch checked={g.announcement.enabled} onChange={v => setIn("announcement", { enabled: v })} label="Announcement banner" hint="Shows a banner at the top of every page." />
              <label className="mt-2 block text-sm font-bold">Message<textarea className="input mt-1.5 !h-auto min-h-20" maxLength={200} placeholder="e.g. Closed this Sunday for a private event." value={g.announcement.text} onChange={e => setIn("announcement", { text: e.target.value })} /></label>
              <p className="mt-1 text-xs text-coffee-600">{g.announcement.text.length}/200. Only shown when switched on and not empty.</p>
            </div>
          </Section>

          <Section icon="clock" title="Opening hours" hint="Manila time. Reservations can only be booked inside these hours.">
            <ul className="divide-y divide-coffee-100">
              {[1, 2, 3, 4, 5, 6, 0].map(i => { const d = g.hours[i]; return (
                <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <span className="w-28 text-sm font-bold">{DAY_NAMES[i]}</span>
                  <button type="button" role="switch" aria-checked={d.open} aria-label={`${DAY_NAMES[i]} open`} onClick={() => setDay(i, { open: !d.open })} className={`min-h-10 rounded-full px-4 text-xs font-bold transition ${d.open ? "bg-green-100 text-green-800" : "bg-coffee-100 text-coffee-600"}`}>{d.open ? "Open" : "Closed"}</button>
                  {d.open && <div className="flex items-center gap-2"><input aria-label={`${DAY_NAMES[i]} opens`} type="time" className="input !h-11 !w-32 tabular-nums" value={d.from} onChange={e => setDay(i, { from: e.target.value })} /><span className="text-coffee-500">to</span><input aria-label={`${DAY_NAMES[i]} closes`} type="time" className="input !h-11 !w-32 tabular-nums" value={d.to} onChange={e => setDay(i, { to: e.target.value })} /></div>}
                </li>); })}
            </ul>
            <button type="button" className="btn-ghost btn-sm mt-3" onClick={() => { const m = g.hours[1]; setG(s => s && { ...s, hours: s.hours.map(() => ({ ...m })) }); }}>Copy Monday to every day</button>
          </Section>

          <Section icon="calendar" title="Days off" hint="Holidays and closures. These dates are crossed out for customers and blocked on the server.">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><p className="mb-1.5 text-sm font-bold">First day closed</p><DatePicker value={offDate} onChange={setOffDate} min={today} max={farEnd} label="First day closed" placeholder="Choose a date" /></div>
              <div><p className="mb-1.5 text-sm font-bold">Last day <span className="font-normal text-coffee-500">(optional, for a range)</span></p><DatePicker value={offEnd} onChange={setOffEnd} min={offDate || today} max={farEnd} label="Last day closed" placeholder="Same day" /></div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2"><input className="input !h-12 min-w-48 flex-1" maxLength={80} value={offReason} onChange={e => setOffReason(e.target.value)} placeholder="Reason, e.g. Christmas Day" aria-label="Reason" /><button type="button" className="btn-primary" onClick={addOff}><Icon name="plus" className="h-4 w-4" /> Add day off</button></div>
            <ul className="mt-4 space-y-2">
              <AnimatePresence initial={false}>
                {g.daysOff.map(d => (
                  <motion.li key={d.id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="flex items-center gap-3 rounded-2xl bg-coffee-50/70 px-4 py-2.5 text-sm">
                    <span className="min-w-0 flex-1"><b>{niceDate(d.date)}{d.endDate ? ` → ${niceDate(d.endDate)}` : ""}</b>{d.reason && <span className="text-coffee-600"> · {d.reason}</span>}{(d.endDate ?? d.date) < today && <span className="ml-2 chip bg-coffee-200 text-coffee-700">past</span>}</span>
                    <button type="button" className="btn-ghost btn-sm !text-red-600" onClick={() => setG(s => s && { ...s, daysOff: s.daysOff.filter(x => x.id !== d.id) })}>Remove</button>
                  </motion.li>
                ))}
              </AnimatePresence>
              {!g.daysOff.length && <li className="text-sm text-coffee-500">No days off scheduled.</li>}
            </ul>
          </Section>

          <Section icon="note" title="Reservations">
            <Switch checked={g.reservationsOpen} onChange={v => set("reservationsOpen", v)} label="Accept online reservations" hint="Turn off to pause bookings (for example when fully booked)." />
            <Switch checked={g.preOrders} onChange={v => set("preOrders", v)} label="Allow pre-orders with a reservation" hint="Guests can add menu items when they book." />
            <Switch checked={g.seatsFromTables} onChange={v => set("seatsFromTables", v)} label="Use my floor plan for capacity" hint="Each time slot holds as many guests as the active tables have seats (Admin → Floor plan)." />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <NumberField label="Seats per time slot" value={g.seatsPerSlot} min={1} max={500} onChange={v => set("seatsPerSlot", v)} hint="Ignored when the switch below is on." />
              <NumberField label="Largest party" value={g.maxPartySize} min={1} max={100} onChange={v => set("maxPartySize", v)} suffix="guests" />
              <NumberField label="Book at least this far ahead" value={g.minLeadMinutes} min={0} max={1440} onChange={v => set("minLeadMinutes", v)} suffix="min" />
              <NumberField label="Book up to this far ahead" value={g.maxAdvanceDays} min={1} max={365} onChange={v => set("maxAdvanceDays", v)} suffix="days" />
              <NumberField label="Last booking before closing" value={g.lastSeatingMinutes} min={0} max={240} onChange={v => set("lastSeatingMinutes", v)} suffix="min" />
              <label className="block text-sm font-bold">Time slot length<select className="input mt-1.5" value={g.slotIntervalMinutes} onChange={e => set("slotIntervalMinutes", Number(e.target.value) as 15 | 30 | 60)}><option value={15}>Every 15 minutes</option><option value={30}>Every 30 minutes</option><option value={60}>Every hour</option></select></label>
            </div>
          </Section>

          <Section icon="cake" title="Stock alerts" hint="Items with limited stock are flagged on the Admin dashboard.">
            <NumberField label="Warn when stock is" value={g.lowStockThreshold} min={0} max={1000} suffix="or less" onChange={v => set("lowStockThreshold", v)} hint="0 turns the warning off." />
          </Section>

          <Section icon="clipboard" title="Waitlist & tables" hint="Floor map and the walk-in waitlist. Build your floor plan in Admin → Floor plan.">
            <Switch checked={g.features.tableMap} onChange={v => setIn("features", { tableMap: v })} label="Table map for staff" hint="Shows the floor plan on the Floor page." />
            <Switch checked={g.features.waitlist} onChange={v => setIn("features", { waitlist: v })} label="Online waitlist" hint="Guests can join from /waitlist while you are open. Entries are deleted after a day." />
          </Section>

          <Section icon="star" title="Customer feedback">
            <Switch checked={g.features.feedback} onChange={v => setIn("features", { feedback: v })} label="Let customers rate their order" hint="A rating link is printed on every receipt." />
          </Section>

          <Section icon="music" title="Music" hint="Playlist, moderation and the speaker are in Admin → Song requests.">
            <Switch checked={g.features.songs} onChange={v => setIn("features", { songs: v })} label="Song requests" hint="Off hides the Songs page everywhere, blocks requests and stops auto-play." />
            <div className={g.features.songs ? "" : "pointer-events-none opacity-40"}>
              <Switch checked={g.features.lyrics} onChange={v => setIn("features", { lyrics: v })} label="Show synced lyrics" hint="Animated word-by-word lyrics under the now-playing card." />
              <Switch checked={g.features.explicitSongs} onChange={v => setIn("features", { explicitSongs: v })} label="Allow explicit songs" />
              <div className={g.features.explicitSongs ? "" : "pointer-events-none opacity-40"}><Switch checked={g.features.explicitApproval} onChange={v => setIn("features", { explicitApproval: v })} label="Explicit songs need approval first" hint="They wait in Admin → Waiting for approval and only play after staff approve. Other songs still play automatically." /></div>
              <Switch checked={g.features.showRequesterNames} onChange={v => setIn("features", { showRequesterNames: v })} label="Show who requested each song" />
            </div>
          </Section>

          <Section icon="card" title="POS & receipts">
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField label="Tax added to orders" value={g.pos.taxPercent} onChange={v => setIn("pos", { taxPercent: v })}  min={0} max={50} step={0.5} suffix="%" hint="0 means no tax. Tax is added after any discount." />
              <NumberField label="Service charge" value={g.pos.serviceChargePercent} min={0} max={30} step={0.5} suffix="%" onChange={v => setIn("pos", { serviceChargePercent: v })} hint="Added on top of every order (after discounts). 0 means none." />
              <NumberField label="Largest discount allowed" value={g.pos.maxDiscountPercent} onChange={v => setIn("pos", { maxDiscountPercent: v })}  min={1} max={100} suffix="%" />
            </div>
            <div className="mt-2">
              <Switch checked={g.pos.tips} onChange={v => setIn("pos", { tips: v })} label="Ask for a tip when taking payment" hint="Tips are kept out of sales totals and counted in the cash drawer." />
              <Switch checked={g.pos.autoPromos} onChange={v => setIn("pos", { autoPromos: v })} label="Apply promos automatically" hint="Set them up in Admin → Promos & happy hours." />
              <Switch checked={g.pos.discounts} onChange={v => setIn("pos", { discounts: v })} label="Allow discounts at the counter" />
              <Switch checked={g.pos.orderNotes} onChange={v => setIn("pos", { orderNotes: v })} label="Kitchen notes on orders" />
              <Switch checked={g.pos.voidReasonRequired} onChange={v => setIn("pos", { voidReasonRequired: v })} label="Ask for a reason when voiding" />
              <Switch checked={g.pos.staffCanRefund} onChange={v => setIn("pos", { staffCanRefund: v })} label="Staff can refund and edit paid orders" hint="Off means only the owner can. Every change is saved with the person's name and reason." />
              <Switch checked={g.pos.requireShift} onChange={v => setIn("pos", { requireShift: v })} label="Require clock-in before taking payment" hint="Makes sure every peso is counted in someone's cash drawer." />
              <Switch checked={g.pos.receiptShowStaff} onChange={v => setIn("pos", { receiptShowStaff: v })} label="Show cashier and barista on receipts" />
              <Switch checked={g.pos.autoPrintReceipt} onChange={v => setIn("pos", { autoPrintReceipt: v })} label="Print the receipt automatically after payment" />
              <Switch checked={g.pos.receiptShowAddress} onChange={v => setIn("pos", { receiptShowAddress: v })} label="Show address and phone on receipts" />
              <Switch checked={g.pos.receiptShowPoints} onChange={v => setIn("pos", { receiptShowPoints: v })} label="Show loyalty points on receipts" />
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-bold">Paper width<select className="input mt-1.5" value={g.pos.receiptPaperMm} onChange={e => setIn("pos", { receiptPaperMm: Number(e.target.value) as 58 | 80 })}><option value={80}>80 mm</option><option value={58}>58 mm</option></select></label>
              <label className="block text-sm font-bold">Printer type<select className="input mt-1.5" value={g.pos.receiptPrinter} onChange={e => setIn("pos", { receiptPrinter: e.target.value as "thermal" | "a4" })}><option value="thermal">Receipt roll (thermal)</option><option value="a4">Normal printer (A4 / Letter)</option></select><span className="mt-1 block text-xs font-normal text-coffee-600">Not sure? Choose "Normal printer", it works with any printer.</span></label>
              <label className="block text-sm font-bold">Receipt top line<input className="input mt-1.5" maxLength={120} value={g.pos.receiptHeader} onChange={e => setIn("pos", { receiptHeader: e.target.value })} placeholder="e.g. TIN 000-000-000" /></label>
              <label className="block text-sm font-bold sm:col-span-2">Receipt footer<input className="input mt-1.5" maxLength={160} value={g.pos.receiptFooter} onChange={e => setIn("pos", { receiptFooter: e.target.value })} /></label>
            </div>
          </Section>

          <Section icon="monitor" title="Customer screen" hint="The /status page for the counter TV. It never shows navigation or a footer.">
            <Switch checked={g.customerScreen.showNowPlaying} onChange={v => setIn("customerScreen", { showNowPlaying: v })} label="Show the song that is playing" />
            <Switch checked={g.customerScreen.showItemCount} onChange={v => setIn("customerScreen", { showItemCount: v })} label="Show item count on each ticket" />
            <Switch checked={g.customerScreen.scale === "large"} onChange={v => setIn("customerScreen", { scale: v ? "large" : "normal" })} label="Extra-large numbers" hint="For a TV seen from across the room." />
          </Section>

          <Section icon="trash" title="Data retention" hint="Keeps Firestore small. Runs daily, and you can run it now. 0 turns a rule off.">
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField label="Delete reservations after" value={g.retention.reservationDays} onChange={v => setIn("retention", { reservationDays: v })}  min={0} max={3650} suffix="days" hint="Counted from the reservation date." />
              <NumberField label="Shrink orders to a minimal record after" value={g.retention.orderCompactDays} onChange={v => setIn("retention", { orderCompactDays: v })}  min={0} max={3650} suffix="days" hint="Keeps date, items and totals only. Sales reports still work." />
              <NumberField label="Delete orders after" value={g.retention.orderDeleteDays} onChange={v => setIn("retention", { orderDeleteDays: v })}  min={0} max={3650} suffix="days" hint="0 keeps the minimal record forever." />
              <NumberField label="Delete customer feedback after" value={g.retention.feedbackDays} min={30} max={3650} suffix="days" onChange={v => setIn("retention", { feedbackDays: v })} />
              <NumberField label="Delete shift and drawer records after" value={g.retention.shiftDays} min={7} max={3650} suffix="days" onChange={v => setIn("retention", { shiftDays: v })} />
              <NumberField label="Clear stuck song requests after" value={g.retention.songStaleHours} onChange={v => setIn("retention", { songStaleHours: v })}  min={1} max={720} suffix="hours" hint="Finished songs are always deleted at once." />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className="btn-ghost" disabled={cleaning} onClick={() => void cleanNow()}>{cleaning ? <Spinner className="h-4 w-4" /> : "Clean up now"}</button>
              <p className="text-xs text-coffee-600">{last?.lastRunAt ? `Last run ${new Date(last.lastRunAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}${last.lastResult ? `: ${last.lastResult.reservations ?? 0} reservations deleted, ${last.lastResult.ordersCompacted ?? 0} orders shrunk, ${last.lastResult.songs ?? 0} songs cleared` : ""}` : "Not run yet. Save your rules first, then run it."}</p>
            </div>
          </Section>

          <div className="sticky bottom-24 z-30 md:bottom-4"><div className="glass flex items-center justify-between gap-3 rounded-2xl p-3"><p className="hidden pl-2 text-sm text-coffee-700 sm:block">Remember to save after changing settings.</p><button className="btn-ember w-full sm:w-auto" type="submit" disabled={saving}>{saving ? <Spinner className="h-4 w-4" /> : "Save settings"}</button></div></div>
        </form>
      )}

      <section className="card mt-6 p-4 sm:p-6" aria-label="Team">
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
