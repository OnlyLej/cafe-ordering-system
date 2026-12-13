// app/admin/report/page.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { Gate, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import DatePicker from "@/components/date-picker";
import { niceDate, peso } from "@/lib/format";
import { todayManila } from "@/lib/time";

type Shift = { id: string; staffName: string; openingFloat: number; expected?: number; closingCount?: number; variance?: number; status: string };
type Report = { date: string; orders: number; paidOrders: number; cancelled: number; fullRefunds: number; gross: number; discounts: number; tax: number; net: number; refunds: number; average: number; service: number; tips: number; items: { name: string; qty: number; revenue: number }[]; staff: { name: string; orders: number; total: number }[]; shifts: Shift[] };

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

/** A plain printable page in its own window, so the site chrome never ends up on paper. */
function printReport(r: Report, cafe = "Daily report") {
  const row = (cells: unknown[], tag = "td") => `<tr>${cells.map((c, i) => `<${tag}${i ? ' style="text-align:right"' : ""}>${esc(c)}</${tag}>`).join("")}</tr>`;
  const html = `<!doctype html><meta charset="utf-8"><title>${esc(cafe)} ${r.date}</title><style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0}h2{font-size:15px;margin:22px 0 6px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:5px 4px;text-align:left}th{font-size:12px;text-transform:uppercase;color:#555}.k td:first-child{font-weight:600}</style>
<h1>${esc(cafe)}: sales report</h1><p>${esc(niceDate(r.date))}</p>
<h2>Summary</h2><table class="k">${[["Paid orders", r.paidOrders], ["Gross sales", peso(r.gross)], ["Discounts", `-${peso(r.discounts)}`], ["Service charge", peso(r.service)], ["Tax", peso(r.tax)], ["Net sales", peso(r.net)], ["Tips", peso(r.tips)], ["Refunded", peso(r.refunds)], ["Average order", peso(r.average)], ["Cancelled orders", r.cancelled]].map(x => row(x)).join("")}</table>
<h2>Best sellers</h2><table>${row(["Item", "Qty", "Sales"], "th")}${r.items.map(i => row([i.name, i.qty, peso(i.revenue)])).join("")}</table>
<h2>By cashier</h2><table>${row(["Cashier", "Orders", "Sales"], "th")}${r.staff.map(s => row([s.name, s.orders, peso(s.total)])).join("")}</table>
<h2>Cash drawers</h2><table>${row(["Staff", "Opening", "Expected", "Counted", "Variance"], "th")}${r.shifts.map(s => row([s.staffName, peso(s.openingFloat), s.expected !== undefined ? peso(s.expected) : "open", s.closingCount !== undefined ? peso(s.closingCount) : "", s.variance !== undefined ? peso(s.variance) : ""])).join("")}</table>
<script>onload=()=>print()</script>`;
  const w = window.open("", "_blank");
  if (w) { w.document.write(html); w.document.close(); }
}

function csv(r: Report) {
  const lines = [["Report", r.date], ["Paid orders", r.paidOrders], ["Gross", r.gross], ["Discounts", r.discounts], ["Tax", r.tax], ["Net", r.net], ["Refunded", r.refunds], [], ["Item", "Qty", "Sales"], ...r.items.map(i => [i.name, i.qty, i.revenue]), [], ["Cashier", "Orders", "Sales"], ...r.staff.map(s => [s.name, s.orders, s.total])];
  const text = lines.map(l => l.map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = `report-${r.date}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

export default function ReportPage() { return <Gate need="admin" title="Owner access only"><ReportView /></Gate>; }

function ReportView() {
  const { call } = useAuth();
  const toast = useToast();
  const today = todayManila();
  const [date, setDate] = useState(today);
  const [r, setR] = useState<Report>();
  const load = useCallback(async () => { setR(undefined); try { setR(await call<Report>(`/admin/report?date=${date}`)); } catch (e) { toast(e instanceof Error ? e.message : "Could not load the report", "err"); } }, [call, date, toast]);
  useEffect(() => { void load(); }, [load]);

  const cards: [string, string][] = r ? [["Net sales", peso(r.net)], ["Paid orders", String(r.paidOrders)], ["Average order", peso(r.average)], ["Discounts", peso(r.discounts)], ["Tax", peso(r.tax)], ["Service charge", peso(r.service)], ["Tips", peso(r.tips)], ["Refunded", peso(r.refunds)]] : [];
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Owner" title={<>Daily <span className="text-grad">report</span></>}>End-of-day sales, refunds, staff and cash drawers for any date.</PageHeader>
      <div className="mt-6 flex flex-wrap items-end gap-3"><div className="w-full sm:w-72"><DatePicker value={date} onChange={setDate} min="2024-01-01" max={today} label="Report date" /></div>
        {r && <><button className="btn-primary" onClick={() => printReport(r)}><Icon name="print" className="h-4 w-4" /> Print</button><button className="btn-ghost bg-white" onClick={() => csv(r)}>Download CSV</button></>}</div>
      {!r ? <div className="skeleton mt-6 h-64" /> : (
        <div className="mt-6 space-y-6">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{cards.map(([k, v]) => <div key={k} className="card min-w-0 p-4"><dt className="truncate text-[11px] font-bold uppercase tracking-wide text-coffee-600">{k}</dt><dd className="mt-1 truncate font-display text-[clamp(1.25rem,5vw,1.75rem)] font-extrabold tabular-nums">{v}</dd></div>)}</dl>
          <section className="card overflow-x-auto p-4 sm:p-6"><h2 className="font-display text-xl font-bold">Best sellers</h2>{!r.items.length ? <p className="mt-2 text-sm text-coffee-600">No sales on this day.</p> : <table className="mt-3 w-full min-w-[20rem] text-sm"><tbody className="divide-y divide-coffee-100">{r.items.map(i => <tr key={i.name}><td className="py-2 font-semibold">{i.name}</td><td className="text-right tabular-nums">{i.qty}</td><td className="text-right tabular-nums">{peso(i.revenue)}</td></tr>)}</tbody></table>}</section>
          <section className="card overflow-x-auto p-4 sm:p-6"><h2 className="font-display text-xl font-bold">By cashier</h2>{!r.staff.length ? <p className="mt-2 text-sm text-coffee-600">No paid orders.</p> : <table className="mt-3 w-full min-w-[20rem] text-sm"><tbody className="divide-y divide-coffee-100">{r.staff.map(s => <tr key={s.name}><td className="py-2 font-semibold">{s.name}</td><td className="text-right tabular-nums">{s.orders} orders</td><td className="text-right tabular-nums">{peso(s.total)}</td></tr>)}</tbody></table>}</section>
          <section className="card overflow-x-auto p-4 sm:p-6"><h2 className="font-display text-xl font-bold">Cash drawers</h2>{!r.shifts.length ? <p className="mt-2 text-sm text-coffee-600">Nobody clocked in on this day.</p> : <table className="mt-3 w-full min-w-[28rem] text-sm"><thead className="text-xs uppercase text-coffee-600"><tr><th className="text-left">Staff</th><th className="text-right">Opening</th><th className="text-right">Expected</th><th className="text-right">Counted</th><th className="text-right">Variance</th></tr></thead><tbody className="divide-y divide-coffee-100">{r.shifts.map(s => <tr key={s.id}><td className="py-2 font-semibold">{s.staffName}</td><td className="text-right tabular-nums">{peso(s.openingFloat)}</td><td className="text-right tabular-nums">{s.expected !== undefined ? peso(s.expected) : "open"}</td><td className="text-right tabular-nums">{s.closingCount !== undefined ? peso(s.closingCount) : "—"}</td><td className={`text-right font-bold tabular-nums ${s.variance ? "text-red-700" : ""}`}>{s.variance !== undefined ? peso(s.variance) : "—"}</td></tr>)}</tbody></table>}</section>
        </div>
      )}
    </main>
  );
}
