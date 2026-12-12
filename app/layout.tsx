// app/layout.tsx
import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import Providers from "@/components/providers";
import Announcement from "@/components/announcement";
import Nav from "@/components/nav";
import credits from "@/public/assets/photos/credits.json";

export const metadata: Metadata = { title: { default: "The Daily Grind", template: "%s · The Daily Grind" }, description: "Coffee, pastries, table reservations, rewards, and a room playlist you control." };
export const viewport: Viewport = { themeColor: "#3b2015", width: "device-width", initialScale: 1 };

// Self-hosted by Next at build time: no render-blocking request to Google Fonts, and no layout jump.
const display = Fraunces({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display", display: "swap" });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-sans", display: "swap" });

const footerLinks: [string, string][] = [["/menu", "Menu"], ["/reserve", "Reserve"], ["/songs", "Songs"], ["/loyalty", "Rewards"], ["/profile", "My account"], ["/status", "Order status"], ["/docs", "Help center"]];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`scroll-smooth ${display.variable} ${sans.variable}`}>
      <body className="antialiased">
        <Providers>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-4 focus:rounded-lg focus:bg-coffee-900 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
          <Announcement />
          <Nav />
          <div id="main">{children}</div>
          <footer className="mt-24 bg-coffee-950 pb-28 text-coffee-200 md:pb-10">
            <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 text-sm sm:grid-cols-3">
              <div><p className="font-display text-2xl font-bold text-white">The Daily Grind</p><p className="mt-3 max-w-xs text-coffee-300">Espresso, pastries, and a playlist you help choose. Open daily 7:00 to 20:00, Manila. Cash only, paid at the counter.</p></div>
              <div><p className="font-bold text-white">Explore</p><ul className="mt-3 grid grid-cols-2 gap-2">{footerLinks.map(([href, label]) => <li key={href}><Link href={href} className="underline-draw hover:text-white">{label}</Link></li>)}</ul></div>
              <div><p className="font-bold text-white">For staff</p><p className="mt-3 text-coffee-300">Use the POS to start orders and take cash. The owner manages the menu and music from the admin panel.</p></div>
            </div>
            <div className="mx-auto max-w-7xl border-t border-white/10 px-5 pt-6 text-xs text-coffee-400">
              <p>&copy; 2026 The Daily Grind. Photos: {credits.photos.map((p, i) => <span key={p.id}>{i ? ", " : ""}<a className="underline" href={p.page} target="_blank" rel="noreferrer">{p.by}</a> ({p.licence})</span>)}.</p>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
