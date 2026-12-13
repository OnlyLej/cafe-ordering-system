// components/receipt.tsx
"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { peso } from "@/lib/format";

export type ReceiptData = {
  cafeName: string; header?: string; address?: string; phone?: string; footer?: string; paperMm: 58 | 80;
  orderNo: string; label?: string; note?: string; createdAt?: string; paidAt?: string; cashier?: string; barista?: string; printer?: "thermal" | "a4";
  lines: { name: string; quantity: number; price: number }[];
  totals: { subtotal: number; discount?: number; service?: number; tax?: number; total: number }; taxPercent?: number; serviceLabel?: number; tip?: number; feedbackUrl?: string; discountReason?: string;
  tendered?: number; change?: number; points?: number; memberName?: string; paid: boolean;
};

const when = (iso?: string) => new Date(iso ?? Date.now()).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });
const Row = ({ l, r, bold }: { l: React.ReactNode; r: React.ReactNode; bold?: boolean }) => <div className={`flex justify-between gap-2 ${bold ? "font-bold" : ""}`}><span className="min-w-0 break-words">{l}</span><span className="shrink-0 tabular-nums">{r}</span></div>;

/**
 * The printed receipt. It is rendered into <body> (outside the page layout) and the print stylesheet hides everything
 * else, so the printer gets one clean, correctly sized slip instead of the website with blank pages around it.
 */
export function Receipt({ data }: { data: ReceiptData | null }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  useEffect(() => { setRoot(document.body); }, []);
  if (!root || !data) return null;
  const d = data;
  return createPortal(
    <div id="receipt-root" aria-hidden="true">
      <style>{d.printer === "a4" ? `@media print { @page { size: A4; margin: 12mm; } #receipt-root { width: 80mm; } }` : `@media print { @page { size: ${d.paperMm}mm auto; margin: 0; } #receipt-root { width: ${d.paperMm}mm; } }`}</style>
      <div className="receipt-paper">
        <p className="receipt-title">{d.cafeName}</p>
        {d.header && <p className="receipt-center">{d.header}</p>}
        {d.address && <p className="receipt-center">{d.address}</p>}
        {d.phone && <p className="receipt-center">{d.phone}</p>}
        <hr />
        <Row l="Order" r={`#${d.orderNo}`} bold />
        {d.label && <Row l="For" r={d.label} />}
        <Row l="Date" r={when(d.paid ? d.paidAt : d.createdAt)} />
        {d.cashier && <Row l="Cashier" r={d.cashier} />}
        {d.barista && <Row l="Barista" r={d.barista} />}
        {d.memberName && <Row l="Member" r={d.memberName} />}
        {!d.paid && <p className="receipt-center receipt-bold">** NOT PAID **</p>}
        <hr />
        {d.lines.map((l, i) => <div key={i} className="receipt-line"><Row l={`${l.quantity} × ${l.name}`} r={peso(l.price * l.quantity)} />{l.quantity > 1 && <p className="receipt-sub">@ {peso(l.price)}</p>}</div>)}
        {d.note && <p className="receipt-sub">Note: {d.note}</p>}
        <hr />
        {(d.totals.discount || d.totals.tax || d.totals.service) ? <Row l="Subtotal" r={peso(d.totals.subtotal)} /> : null}
        {d.totals.discount ? <Row l={`Discount${d.discountReason ? ` (${d.discountReason})` : ""}`} r={`-${peso(d.totals.discount)}`} /> : null}
        {d.totals.service ? <Row l={`Service charge ${d.serviceLabel ?? ""}%`} r={peso(d.totals.service)} /> : null}
        {d.totals.tax ? <Row l={`Tax ${d.taxPercent ?? ""}%`} r={peso(d.totals.tax)} /> : null}
        <Row l="TOTAL" r={peso(d.totals.total)} bold />
        {d.paid && d.tip ? <Row l="Tip" r={peso(d.tip)} /> : null}
        {d.paid && d.tip ? <Row l="Amount paid" r={peso(d.totals.total + d.tip)} bold /> : null}
        {d.paid && d.tendered !== undefined && <><Row l="Cash" r={peso(d.tendered)} /><Row l="Change" r={peso(d.change ?? 0)} /></>}
        {d.paid && d.points ? <p className="receipt-center">You earned {d.points} point{d.points > 1 ? "s" : ""}!</p> : null}
        <hr />
        {d.footer && <p className="receipt-center">{d.footer}</p>}
        {d.paid && d.feedbackUrl && <><p className="receipt-center">How did we do? Rate your order:</p><p className="receipt-center receipt-url">{d.feedbackUrl}</p></>}
      </div>
    </div>,
    root,
  );
}

/** Opens the browser print dialog for the receipt that is currently rendered. */
export function printReceipt() { window.requestAnimationFrame(() => window.setTimeout(() => window.print(), 60)); }
