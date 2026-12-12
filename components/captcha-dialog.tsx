// components/captcha-dialog.tsx
"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Turnstile from "./turnstile";

export const CAPTCHA_ON = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

/**
 * Cloudflare Turnstile in a pop-up. It is only mounted while `open` is true, so the widget (and its script)
 * appear only after the person pressed the button. `onToken` fires once the check passes.
 */
export default function CaptchaDialog({ open, onToken, onClose, title = "Quick check" }: { open: boolean; onToken: (token: string) => void; onClose: () => void; title?: string }) {
  const [key, setKey] = useState(0);
  useEffect(() => { if (open) setKey(k => k + 1); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[68] grid place-items-end bg-coffee-950/60 p-3 backdrop-blur-sm sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} initial={{ y: 60, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 340, damping: 28 }}
            className="w-full max-w-sm rounded-[2rem] bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center shadow-lift">
            <p className="font-display text-xl font-bold">{title}</p>
            <p className="mt-1 text-sm text-coffee-600">Please confirm you're a person. It only takes a moment.</p>
            <div className="mt-4 flex min-h-[70px] justify-center"><Turnstile onToken={t => { if (t) onToken(t); }} resetKey={key} /></div>
            <button type="button" className="btn-ghost mt-4 w-full" onClick={onClose}>Cancel</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
