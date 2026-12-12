// components/site-footer.tsx
"use client";

import Link from "next/link";
import { summarizeHours } from "@/lib/hours";
import { useSettings } from "./use-settings";

type Credit = { id: string; by: string; page: string; licence: string };

export default function SiteFooter({ credits }: { credits: Credit[] }) {
  const { settings: s } = useSettings();
  const links: [string, string][] = [["/menu", "Menu"], ["/reserve", "Reserve"], ...(s.features.songs ? [["/songs", "Songs"] as [string, string]] : []), ["/loyalty", "Rewards"], ["/profile", "My account"], ["/status", "Order status"], ["/docs", "Help center"]];
  return (
    <footer className="mt-24 bg-coffee-950 pb-28 text-coffee-200 md:pb-10">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 text-sm sm:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-bold text-white">{s.cafeName}</p>
          <p className="mt-3 max-w-xs text-coffee-300">{s.tagline} Cash only, paid at the counter.</p>
          {s.address && <p className="mt-3 text-coffee-300">{s.address}</p>}
          {s.phone && <p className="text-coffee-300"><a className="underline-draw" href={`tel:${s.phone.replace(/[^+\d]/g, "")}`}>{s.phone}</a></p>}
        </div>
        <div>
          <p className="font-bold text-white">Opening hours</p>
          <ul className="mt-3 space-y-1 text-coffee-300">{summarizeHours(s.hours).split(" · ").map(x => <li key={x}>{x}</li>)}</ul>
          <p className="mt-2 text-xs text-coffee-400">Manila time</p>
        </div>
        <div><p className="font-bold text-white">Explore</p><ul className="mt-3 grid grid-cols-2 gap-2">{links.map(([href, label]) => <li key={href}><Link href={href} className="underline-draw hover:text-white">{label}</Link></li>)}</ul></div>
      </div>
      <div className="mx-auto max-w-7xl border-t border-white/10 px-5 pt-6 text-xs text-coffee-400">
        <p>&copy; {new Date().getFullYear()} {s.cafeName}. Photos: {credits.map((p, i) => <span key={p.id}>{i ? ", " : ""}<a className="underline" href={p.page} target="_blank" rel="noreferrer">{p.by}</a> ({p.licence})</span>)}.</p>
      </div>
    </footer>
  );
}
