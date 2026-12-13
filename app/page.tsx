// app/page.tsx
"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { CountUp, Magnetic, Reveal, SteamCup, StaggerInView, Item, itemVariant, Tilt, Equalizer } from "@/components/ui";
import { Icon, type IconName } from "@/components/icon";
import HoursBadge from "@/components/hours-badge";
import { useSettings } from "@/components/use-settings";
import { useT } from "@/components/lang";

const features = [
  { href: "/menu", icon: "cake", k: "home.f1", tone: "from-amber-100 to-orange-50" },
  { href: "/reserve", icon: "calendar", k: "home.f2", tone: "from-orange-100 to-rose-50" },
  { href: "/songs", icon: "music", k: "home.f3", tone: "from-stone-100 to-amber-50" },
  { href: "/loyalty", icon: "star", k: "home.f4", tone: "from-yellow-100 to-orange-50" },
] as const;
const marquee = ["Espresso", "Flat white", "Cafe latte", "Cold brew", "Butter croissant", "Matcha", "Mocha", "Americano", "Cinnamon roll", "Cappuccino"];
const steps = ["home.s1", "home.s2", "home.s3"] as const;

export default function Home() {
  const { settings } = useSettings();
  const { t } = useT();
  const [promos, setPromos] = useState<{ id: string; name: string; type: string; value: number; from?: string; to?: string }[]>([]);
  useEffect(() => { void fetch("/api/v1/promos").then(r => r.json()).then(b => setPromos(b.data ?? [])).catch(() => {}); }, []);
  const shown = features.filter(f => settings.features.songs || f.href !== "/songs");
  const openDays = settings.hours.filter(d => d.open).length;
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", "22%"]);
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", "-12%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  return (
    <main>
      <section ref={hero} className="relative -mt-[76px] flex min-h-[100svh] items-center overflow-hidden bg-coffee-950 text-white">
        <motion.img style={{ y: imgY }} src="/assets/photos/photo-m187311853-1200.webp" alt="A barista tamping coffee in a portafilter beside an espresso machine" className="absolute inset-0 h-[120%] w-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-t from-coffee-950 via-coffee-950/60 to-coffee-950/30" />
        <div aria-hidden className="absolute -left-24 top-24 h-80 w-80 animate-blob bg-ember-500/35 blur-3xl" />
        <div aria-hidden className="absolute -right-20 bottom-10 h-96 w-96 animate-blob bg-amber-400/20 blur-3xl [animation-delay:-6s]" />
        {(["coffee", "bean", "croissant", "bean", "cookie"] as const).map((e, i) => (
          <span key={i} aria-hidden className="absolute animate-floaty opacity-40" style={{ left: `${8 + i * 21}%`, top: `${18 + ((i * 37) % 55)}%`, animationDelay: `${i * -1.4}s` }}><Icon name={e} className="h-9 w-9 text-ember-400 sm:h-14 sm:w-14" strokeWidth={1.5} /></span>
        ))}

        <motion.div style={{ y: textY, opacity: fade }} className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-5 pb-16 pt-36 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-orange-200 backdrop-blur">
              <HoursBadge />
            </motion.p>
            <h1 className="mt-6 font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl lg:text-8xl">
              {["Coffee", "worth"].map((w, i) => <motion.span key={w} initial={{ opacity: 0, y: 50, rotate: 3 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.1 + i * 0.12, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="mr-4 inline-block">{w}</motion.span>)}
              <motion.span initial={{ opacity: 0, y: 50, rotate: 3 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.34, duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="text-grad inline-block italic">the grind.</motion.span>
            </h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-6 max-w-lg text-lg text-coffee-200">{t("home.hero")}</motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }} className="mt-9 flex flex-wrap gap-3">
              <Magnetic><Link href="/reserve" className="btn-ember !px-7 !py-4 text-base">{t("home.reserveCta")} <span aria-hidden>→</span></Link></Magnetic>
              <Magnetic><Link href="/menu" className="btn !border !border-white/25 !bg-white/10 !px-7 !py-4 text-base text-white backdrop-blur hover:!bg-white/20">{t("home.menuCta")}</Link></Magnetic>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.8, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ delay: 0.5, type: "spring", stiffness: 120, damping: 14 }} className="hidden justify-self-center lg:block">
            <Tilt className="glass-dark rounded-[2rem] p-8 text-center" max={10}>
              <SteamCup className="mx-auto mt-6 h-36 w-36" />
              <p className="mt-6 font-display text-2xl font-bold">Today's pour</p>
              <p className="mt-1 text-sm text-coffee-300">Single-origin espresso · notes of cocoa</p>
              <div className="mt-5 flex items-center justify-center gap-3 text-orange-300"><Equalizer className="h-5" /><span className="text-xs font-bold uppercase tracking-widest">Now playing in the cafe</span></div>
            </Tilt>
          </motion.div>
        </motion.div>
        <motion.div aria-hidden animate={{ y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 2 }} className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-xs font-bold uppercase tracking-[0.3em] text-white/50 sm:block">Scroll ↓</motion.div>
      </section>

      {promos.length > 0 && (
        <section aria-label={t("promo.today")} className="mx-auto -mt-6 max-w-7xl px-4 sm:px-5">
          <ul className="relative z-10 flex flex-wrap gap-2">{promos.map(p => <li key={p.id} className="flex items-center gap-2 rounded-full bg-ember-500 px-4 py-2 text-sm font-bold text-white shadow-glow"><Icon name="sparkles" className="h-4 w-4" /><span>{t("promo.today")}: {p.name} · {p.type === "percent" ? `${p.value}%` : `₱${p.value}`} off{p.from && p.to ? ` · ${p.from}–${p.to}` : ""}</span></li>)}</ul>
        </section>
      )}

      <div className="overflow-hidden border-y border-coffee-100 bg-coffee-900 py-4 text-orange-100" aria-hidden>
        <div className="flex w-max animate-marquee gap-10 whitespace-nowrap font-display text-xl font-bold">
          {[...marquee, ...marquee, ...marquee, ...marquee].map((w, i) => <span key={i} className="flex items-center gap-10">{w}<Icon name="sparkles" className="h-4 w-4 text-ember-500" /></span>)}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-5 py-24">
        <Reveal><p className="eyebrow">{t("home.everything")}</p><h2 className="mt-2 max-w-2xl font-display text-4xl font-bold sm:text-5xl">{t("home.skip")} <span className="text-grad">{t("home.vibe")}</span></h2></Reveal>
        <StaggerInView className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map(f => (
            <Item key={f.href} variants={itemVariant}>
              <Tilt className="h-full rounded-3xl">
                <Link href={f.href} className={`group flex h-full flex-col rounded-3xl border border-coffee-100 bg-gradient-to-br ${f.tone} p-6 shadow-soft transition-shadow hover:shadow-lift`}>
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-ember-600 shadow-soft transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-110"><Icon name={f.icon as IconName} className="h-7 w-7" /></span>
                  <h3 className="mt-5 font-display text-xl font-bold">{t(`${f.k}.t`)}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-coffee-700">{t(`${f.k}.b`)}</p>
                  <span className="mt-5 text-sm font-bold text-ember-600">{t("home.open")} <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1.5">→</span></span>
                </Link>
              </Tilt>
            </Item>
          ))}
        </StaggerInView>
      </section>

      <section className="bg-coffee-900 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow !text-orange-300">{t("home.how")}</p>
            <h2 className="mt-2 font-display text-4xl font-bold sm:text-5xl">{t("home.three")}</h2>
            <ol className="mt-10 space-y-6">
              {steps.map((k, i) => (
                <motion.li key={k} initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.15, duration: 0.6 }} className="flex gap-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ember-500 font-display text-xl font-bold shadow-glow">{i + 1}</span>
                  <div><p className="font-display text-xl font-bold">{t(`${k}.t`)}</p><p className="text-coffee-300">{t(`${k}.b`)}</p></div>
                </motion.li>
              ))}
            </ol>
            <dl className="mt-12 grid grid-cols-3 gap-4 text-center">
              {[[openDays, "days open a week", ""], [100, "pts = a free drink", ""], [settings.minLeadMinutes, "min booking lead", ""]].map(([n, l]) => (
                <div key={l as string} className="rounded-2xl bg-white/5 p-4"><dd className="font-display text-3xl font-bold text-orange-300"><CountUp key={n as number} value={n as number} /></dd><dt className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-coffee-300">{l as string}</dt></div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={0.15}>
            <div className="relative">
              { }
              <img src="/assets/photos/photo-m28989985-1200.webp" alt="Espresso running from a bottomless portafilter into a small white cup" loading="lazy" className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-lift" />
              <motion.div animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 4 }} className="glass absolute -bottom-6 -left-4 rounded-2xl px-5 py-3 text-coffee-900 sm:-left-8"><p className="text-xs font-bold uppercase tracking-wider text-ember-600">Fresh every morning</p><p className="font-display text-lg font-bold">Baked at 6 AM</p></motion.div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-24 text-center">
        <Reveal>
          <h2 className="font-display text-4xl font-bold sm:text-6xl">Ready for a <span className="text-grad">better coffee run?</span></h2>
          <p className="mx-auto mt-4 max-w-lg text-coffee-700">Cash only, paid at the counter. Sign in with Google to collect points.</p>
          <div className="mt-8 flex justify-center gap-3"><Magnetic><Link href="/reserve" className="btn-ember !px-8 !py-4 text-base">Reserve now</Link></Magnetic><Magnetic><Link href="/loyalty" className="btn-ghost !px-8 !py-4 text-base">My rewards</Link></Magnetic></div>
        </Reveal>
      </section>
    </main>
  );
}
