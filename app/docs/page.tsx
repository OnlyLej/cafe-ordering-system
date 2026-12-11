// app/docs/page.tsx
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { marked } from "marked";
import { Icon, type IconName } from "@/components/icon";

export const metadata = { title: "Help center" };
const GUIDES: [string, string, string, IconName][] = [
  ["guide-customer", "Customer guide", "Reserve, pre-order, earn rewards, request songs.", "wave"],
  ["guide-pos-staff", "POS & counter", "Start orders from codes, ring up walk-ins, take cash.", "card"],
  ["guide-songs-staff", "Song moderation", "Approve, skip and block requests.", "music"],
  ["guide-menu-manager", "Menu manager", "Edit the catalog and publish.", "cake"],
  ["guide-owner-admin", "Owner guide", "Roles, settings, and daily checks.", "key"],
  ["troubleshooting", "Troubleshooting", "Fix the common problems fast.", "wrench"],
  ["setup-local", "Local setup", "Run the project on your computer.", "laptop"],
  ["setup-firebase", "Firebase setup", "Project, service account and roles.", "flame"],
  ["setup-vercel", "Deploy to Vercel", "Environment variables and go-live.", "rocket"],
  ["runbook", "Runbook", "Operating procedures.", "clipboard"],
];

export default async function Docs({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const { g } = await searchParams;
  const slug = GUIDES.some(x => x[0] === g) || /^[a-z0-9-]+$/.test(g ?? "") ? g : undefined;
  const file = slug ? path.join(process.cwd(), "docs", `${slug}.md`) : "";
  const html = file && fs.existsSync(file) ? await marked.parse(fs.readFileSync(file, "utf8")) : null;
  return (
    <main className="mx-auto max-w-5xl px-5 py-10 lg:py-14">
      <p className="eyebrow">Help center</p>
      <h1 className="h-page mt-2">{html ? GUIDES.find(x => x[0] === slug)?.[1] ?? "Guide" : <>How can we <span className="text-grad">help?</span></>}</h1>
      {html ? (
        <>
          <Link href="/docs" className="btn-ghost btn-sm mt-5">← All guides</Link>
          <article className="doc card mt-6 p-6 sm:p-10" dangerouslySetInnerHTML={{ __html: html }} />
        </>
      ) : (
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {GUIDES.filter(([s]) => fs.existsSync(path.join(process.cwd(), "docs", `${s}.md`))).map(([s, t, b, icon]) => (
            <Link key={s} href={`/docs?g=${s}`} className="card group flex items-start gap-4 p-5 transition-all hover:-translate-y-1 hover:shadow-lift"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-coffee-100 text-coffee-800 transition group-hover:rotate-[-8deg] group-hover:scale-110"><Icon name={icon} className="h-6 w-6" /></span><div><p className="font-display text-lg font-bold">{t}</p><p className="mt-1 text-sm text-coffee-600">{b}</p></div></Link>
          ))}
        </div>
      )}
    </main>
  );
}
