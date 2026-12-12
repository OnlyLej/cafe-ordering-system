"use client";

import { useEffect, useRef } from "react";

type TurnstileWidget = { render: (container: HTMLElement, options: { sitekey: string; theme?: string; size?: string; callback: (token: string) => void; "error-callback": () => void; "expired-callback": () => void }) => string; remove: (widgetId: string) => void; reset: (widgetId?: string) => void };

declare global {
  interface Window { turnstile?: TurnstileWidget }
}

/** Cloudflare Turnstile widget. Bump `resetKey` to force a fresh captcha (after an error, a submit, or a success). */
export default function Turnstile({ onToken, resetKey = 0 }: { onToken: (token: string) => void; resetKey?: number }) {
  const container = useRef<HTMLDivElement>(null);
  const tokenCb = useRef(onToken);
  useEffect(() => { tokenCb.current = onToken; });
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!siteKey || !container.current) return;
    let widgetId = "";
    const render = () => {
      if (!container.current || !window.turnstile) return;
      widgetId = window.turnstile.render(container.current, {
        sitekey: siteKey,
        callback: t => tokenCb.current(t),
        "error-callback": () => tokenCb.current(""),
        "expired-callback": () => tokenCb.current(""),
      });
    };
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://challenges.cloudflare.com/turnstile/v0/api.js"]');
    if (existing) {
      if (existing.dataset.loaded) render();
      else existing.addEventListener("load", render);
      return () => { window.turnstile?.remove(widgetId); existing.removeEventListener("load", render); };
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.onload = () => { script.dataset.loaded = "true"; render(); };
    document.head.appendChild(script);
    return () => window.turnstile?.remove(widgetId);
  }, [siteKey, resetKey]);

  if (!siteKey) return null;
  return <div key={resetKey} ref={container} className="min-h-16" />;
}