// components/site-chrome.tsx
"use client";

import { usePathname } from "next/navigation";
import Announcement from "./announcement";
import Nav from "./nav";

/** Routes that show only their content: no banner, navigation or footer. Used for the customer screen on the counter TV. */
const BARE = ["/status"];

export default function SiteChrome({ footer, children }: { footer: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  if (BARE.some(p => path === p || path.startsWith(`${p}/`))) return <div id="main">{children}</div>;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-4 focus:rounded-lg focus:bg-coffee-900 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <Announcement />
      <Nav />
      <div id="main">{children}</div>
      {footer}
    </>
  );
}
