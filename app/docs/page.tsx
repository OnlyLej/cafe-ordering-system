// app/docs/page.tsx
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { marked } from "marked";
import { Icon, type IconName } from "@/components/icon";

export const metadata = { title: "Help center" };
type Guide = [slug: string, title: string, blurb: string, icon: IconName];
const SECTIONS: [string, Guide[]][] = [
  ["For staff", [
    ["staff-manual", "Staff manual", "A full shift: hours, POS, receipts, kitchen, music, closing.", "clipboard"],
    ["guide-pos-staff", "POS & counter", "Orders, discounts, payment, receipts, corrections.", "card"],
    ["guide-songs-staff", "Music & song moderation", "Requests, speaker, keeping music going.", "music"],
    ["guide-menu-manager", "Menu manager", "Edit the catalog and publish.", "cake"],
    ["troubleshooting", "Troubleshooting", "Fix the common problems fast.", "wrench"],
  ]],
  ["For the owner", [
    ["guide-owner-admin", "Owner guide", "Roles, every setting, retention, daily checks.", "key"],
    ["runbook", "Runbook", "Operating procedures, cron, keep-alive.", "book"],
    ["deployment-checklist", "Deployment checklist", "Before going live.", "rocket"],
  ]],
  ["For customers", [["guide-customer", "Customer guide", "Reserve, pre-order, earn rewards, request songs.", "wave"]]],
  ["Setup & technical", [
    ["setup-local", "Local setup", "Run the project on your computer.", "laptop"],
    ["setup-firebase", "Firebase setup", "Project, service account and roles.", "flame"],
    ["setup-vercel", "Deploy to Vercel", "Environment variables and go-live.", "rocket"],
    ["setup-spotify-premium", "Spotify setup", "Connect the cafe speaker.", "music"],
    ["setup-music-free", "Music without Premium", "Alternatives.", "headphones"],
    ["setup-redis", "Redis rate limits", "Optional.", "lock"],
    ["configuration", "Configuration", "Environment variables and settings.", "settings"],
    ["architecture", "Architecture", "How the pieces fit.", "dashboard"],
    ["data-model", "Data model", "Collections and retention.", "receipt"],
    ["api", "API", "Endpoints.", "monitor"],
    ["security", "Security", "Rules and roles.", "lock"],
    ["testing", "Testing", "Run the checks.", "check"],
    ["contributing", "Contributing", "Working on the code.", "edit"],
  ]],
];
const GUIDES: Guide[] = SECTIONS.flatMap(([, g]) => g);

export default async function Docs({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const { g } = await searchParams;
  const slug = /^[a-z0-9-]+$/.test(g ?? "") ? g : undefined;
  const file = slug ? path.join(process.cwd(), "docs", `${slug}.md`) : "";
  const html = file && fs.existsSync(file) ? await marked.parse(fs.readFileSync(file, "utf8")) : null;
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <p className="eyebrow">Help center</p>
      <h1 className="h-page mt-2">{html ? GUIDES.find(x => x[0] === slug)?.[1] ?? "Guide" : <>How can we <span className="text-grad">help?</span></>}</h1>
      {html ? (
        <>
          <Link href="/docs" className="btn-ghost btn-sm mt-5">← All guides</Link>
          <article className="doc card mt-6 p-6 sm:p-10" dangerouslySetInnerHTML={{ __html: html }} />
        </>
      ) : (
        <div className="mt-10 space-y-10">
          {SECTIONS.map(([heading, list]) => {
            const shown = list.filter(([sl]) => fs.existsSync(path.join(process.cwd(), "docs", `${sl}.md`)));
            return shown.length ? (
              <section key={heading}>
                <h2 className="font-display text-2xl font-bold">{heading}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {shown.map(([sl, t, b, icon]) => (
                    <Link key={sl} href={`/docs?g=${sl}`} className="card group flex items-start gap-4 p-4 transition-all hover:-translate-y-1 hover:shadow-lift sm:p-5"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-coffee-100 text-coffee-800 transition group-hover:rotate-[-8deg] group-hover:scale-110"><Icon name={icon} className="h-6 w-6" /></span><div><p className="font-display text-lg font-bold">{t}</p><p className="mt-1 text-sm text-coffee-600">{b}</p></div></Link>
                  ))}
                </div>
              </section>
            ) : null;
          })}
        </div>
      )}
    </main>
  );
}
