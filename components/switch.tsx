// components/switch.tsx
"use client";

import { motion } from "framer-motion";

/** An animated on/off switch with a label and optional help text. Use instead of a bare checkbox. */
export function Switch({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={`flex min-h-12 cursor-pointer items-start gap-4 rounded-2xl px-1 py-2 ${disabled ? "cursor-not-allowed opacity-50" : ""}`}>
      <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{label}</span>{hint && <span className="mt-0.5 block text-xs text-coffee-600">{hint}</span>}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-offset-4 ${checked ? "bg-ember-500" : "bg-coffee-200"}`}>
        <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className={`absolute top-0.5 h-6 w-6 rounded-full !bg-white shadow-soft ${checked ? "right-0.5" : "left-0.5"}`} />
      </button>
    </label>
  );
}

/** A number box with a unit label, sized for thumbs. */
export function NumberField({ label, hint, value, onChange, min, max, step = 1, suffix }: { label: string; hint?: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <label className="block text-sm font-bold">{label}
      <span className="relative mt-1.5 block">
        <input className={`input tabular-nums ${suffix ? "!pr-16" : ""}`} type="number" inputMode="decimal" min={min} max={max} step={step} value={Number.isFinite(value) ? value : ""} onChange={e => onChange(e.target.value === "" ? NaN : Number(e.target.value))} />
        {suffix && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-coffee-500">{suffix}</span>}
      </span>
      {hint && <span className="mt-1 block text-xs font-normal text-coffee-600">{hint}</span>}
    </label>
  );
}
