// components/announcement.tsx
"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icon";

/** Shows the owner's announcement across the top of the site. Visitors can close it, and it comes back when the text changes. */
export default function Announcement() {
  const [text, setText] = useState("");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/v1/settings/public").then(r => r.json()).then(b => {
      if (!live) return;
      const t = String(b.data?.announcement ?? "");
      setText(t);
      try { setHidden(sessionStorage.getItem("announcement-closed") === t); } catch { /* private mode */ }
    }).catch(() => {});
    return () => { live = false; };
  }, []);

  if (!text || hidden) return null;
  return (
    <div role="status" className="relative z-30 flex items-center justify-center gap-3 bg-coffee-900 px-4 py-2.5 text-center text-sm font-semibold text-orange-50">
      <Icon name="bell" className="h-4 w-4 shrink-0 text-ember-400" />
      <p className="max-w-3xl">{text}</p>
      <button type="button" aria-label="Close announcement" className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-white/10" onClick={() => { setHidden(true); try { sessionStorage.setItem("announcement-closed", text); } catch { /* ignore */ } }}><Icon name="x" className="h-4 w-4" /></button>
    </div>
  );
}
