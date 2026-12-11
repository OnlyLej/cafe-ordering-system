// components/ui.tsx
"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform, type HTMLMotionProps } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./providers";
import { Icon, type IconName } from "./icon";

/** Fades and lifts its children into view when scrolled to. */
export function Reveal({ children, delay = 0, y = 28, className = "", as = "div" }: { children: React.ReactNode; delay?: number; y?: number; className?: string; as?: "div" | "section" | "li" | "article" }) {
  const Tag = motion[as] as typeof motion.div;
  return <Tag className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}>{children}</Tag>;
}

/** Staggered container: children using <Item/> pop in one after another. */
export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
export const itemVariant = { hidden: { opacity: 0, y: 24, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } } };
export function Stagger({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <motion.div className={className} variants={stagger} initial="hidden" animate="show">{children}</motion.div>;
}
export function StaggerInView({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <motion.div className={className} variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }}>{children}</motion.div>;
}
export const Item = motion.div;

/** A number that counts up (and re-counts when it changes). */
export function CountUp({ value, duration = 1.1, prefix = "", decimals = 0 }: { value: number; duration?: number; prefix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const from = useRef(0);
  useEffect(() => {
    if (!inView) return;
    const node = ref.current; if (!node) return;
    if (reduce) { node.textContent = prefix + value.toFixed(decimals); return; }
    const controls = animate(from.current, value, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: v => { node.textContent = prefix + v.toFixed(decimals); } });
    from.current = value;
    return () => controls.stop();
  }, [value, inView, duration, prefix, decimals, reduce]);
  return <span ref={ref}>{prefix}{(0).toFixed(decimals)}</span>;
}

/** Card that tilts toward the pointer with a soft light spot. */
export function Tilt({ children, className = "", max = 7, ...rest }: { children: React.ReactNode; className?: string; max?: number } & Omit<HTMLMotionProps<"div">, "children">) {
  const x = useMotionValue(0.5), y = useMotionValue(0.5);
  const rx = useSpring(useTransform(y, [0, 1], [max, -max]), { stiffness: 220, damping: 20 });
  const ry = useSpring(useTransform(x, [0, 1], [-max, max]), { stiffness: 220, damping: 20 });
  const glow = useTransform([x, y], ([a, b]) => `radial-gradient(420px circle at ${(a as number) * 100}% ${(b as number) * 100}%, rgba(249,115,22,.14), transparent 55%)`);
  return (
    <motion.div {...rest} className={`relative ${className}`} style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={e => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left) / r.width); y.set((e.clientY - r.top) / r.height); }}
      onPointerLeave={() => { x.set(0.5); y.set(0.5); }}>
      {children}
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: glow }} />
    </motion.div>
  );
}

/** Button that is gently pulled toward the cursor. */
export function Magnetic({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const x = useSpring(0, { stiffness: 220, damping: 14 }), y = useSpring(0, { stiffness: 220, damping: 14 });
  return (
    <motion.div className={`inline-block ${className}`} style={{ x, y }}
      onPointerMove={e => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * 0.18); y.set((e.clientY - r.top - r.height / 2) * 0.28); }}
      onPointerLeave={() => { x.set(0); y.set(0); }}>{children}</motion.div>
  );
}

/** Canvas-free confetti: coloured pieces burst upward and fall. Re-fires whenever `fire` changes. */
export function Confetti({ fire }: { fire: number }) {
  const reduce = useReducedMotion();
  const [pieces, setPieces] = useState<{ id: number; x: number; r: number; c: string; d: number; s: number }[]>([]);
  useEffect(() => {
    if (!fire || reduce) return;
    const colors = ["#f97316", "#a05a24", "#fbbf24", "#3b2015", "#fb7185", "#34d399"];
    setPieces(Array.from({ length: 70 }, (_, i) => ({ id: fire * 100 + i, x: (Math.random() - 0.5) * 900, r: Math.random() * 720 - 360, c: colors[i % colors.length], d: 0.9 + Math.random() * 1.3, s: 6 + Math.random() * 8 })));
    const t = setTimeout(() => setPieces([]), 2600);
    return () => clearTimeout(t);
  }, [fire, reduce]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[65] overflow-hidden">
      {pieces.map(p => (
        <motion.span key={p.id} className="absolute left-1/2 top-[45%] block rounded-[2px]" style={{ width: p.s, height: p.s * 0.5, background: p.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: p.x, y: [0, -260 - Math.random() * 120, 520], opacity: [1, 1, 0], rotate: p.r }} transition={{ duration: p.d + 0.8, ease: "easeOut" }} />
      ))}
    </div>
  );
}

export function Equalizer({ playing = true, className = "h-5" }: { playing?: boolean; className?: string }) {
  return (
    <span aria-hidden className={`inline-flex items-end gap-[3px] ${className} ${playing ? "" : "eq-paused"}`}>
      {[0, 180, 90, 270, 45].map((d, i) => <span key={i} className="eq-bar" style={{ animationDelay: `${d}ms` }} />)}
    </span>
  );
}

/** An espresso cup with steam wisps. Pure CSS/SVG. */
export function SteamCup({ className = "h-28 w-28" }: { className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden>
      <span className="steam-wisp left-[34%]" style={{ animationDelay: "0s" }} />
      <span className="steam-wisp left-[50%]" style={{ animationDelay: "0.9s" }} />
      <span className="steam-wisp left-[64%]" style={{ animationDelay: "1.8s" }} />
      <svg viewBox="0 0 120 100" className="absolute inset-0 h-full w-full">
        <ellipse cx="58" cy="88" rx="44" ry="7" fill="#000" opacity=".18" />
        <path d="M18 34h80v16c0 22-16 38-40 38S18 72 18 50V34z" fill="#fff8f0" />
        <path d="M18 34h80v6H18z" fill="#e3c8a9" />
        <ellipse cx="58" cy="34" rx="40" ry="8" fill="#713b20" />
        <ellipse cx="58" cy="33" rx="30" ry="5" fill="#a05a24" opacity=".7" />
        <path d="M98 42c16-2 20 22 0 24" fill="none" stroke="#fff8f0" strokeWidth="7" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return <span aria-label="Loading" className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

export function PageHeader({ eyebrow, title, children, right }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="h-page mt-2">{title}</h1>
        {children && <p className="mt-3 max-w-xl text-coffee-700">{children}</p>}
      </motion.div>
      {right}
    </div>
  );
}

export function Empty({ icon = "coffee", title, children, action }: { icon?: IconName; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-coffee-200 bg-white/60 p-8 text-center">
      <div className="mx-auto grid h-14 w-14 animate-floaty place-items-center rounded-2xl bg-coffee-100 text-coffee-700"><Icon name={icon} className="h-7 w-7" /></div>
      <p className="mt-4 font-display text-lg font-bold text-coffee-900">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-coffee-700">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/** Wrap a page that needs a signed-in user (optionally a role). Shows a friendly gate otherwise. */
export function Gate({ children, need = "user", title, text }: { children: React.ReactNode; need?: "user" | "staff" | "admin"; title?: string; text?: string }) {
  const { user, loading, isStaff, isAdmin, signIn, configured } = useAuth();
  const ok = need === "user" ? !!user : need === "staff" ? isStaff : isAdmin;
  if (loading) return <div className="mx-auto max-w-3xl px-4 py-20"><div className="skeleton h-48" /></div>;
  if (ok) return <>{children}</>;
  const denied = !!user;
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="card p-10 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-coffee-900 text-white"><Icon name={denied ? "lock" : "wave"} className="h-8 w-8" /></div>
        <h1 className="mt-5 font-display text-3xl font-bold">{denied ? "Staff access only" : title ?? "Sign in to continue"}</h1>
        <p className="mt-3 text-coffee-700">{denied ? "Your account does not have the right role for this page. Ask the owner to grant it (see docs/guide-owner-admin.md), then sign out and back in." : text ?? "Use your Google account. It only takes a second."}</p>
        {!denied && <button type="button" className="btn-ember mt-6" onClick={() => void signIn()} disabled={!configured}>Continue with Google</button>}
        {!configured && <p className="mt-3 text-xs text-red-700">Firebase is not configured: check the NEXT_PUBLIC_FIREBASE_* values in .env.local.</p>}
      </motion.div>
    </main>
  );
}
