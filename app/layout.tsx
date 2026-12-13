// app/layout.tsx
import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Providers from "@/components/providers";
import { THEME_SCRIPT } from "@/components/theme";
import SiteChrome from "@/components/site-chrome";
import SiteFooter from "@/components/site-footer";
import MusicKeeper from "@/components/music-keeper";
import credits from "@/public/assets/photos/credits.json";

export const metadata: Metadata = { title: { default: "The Daily Grind", template: "%s · The Daily Grind" }, description: "Coffee, pastries, table reservations, rewards, and a room playlist you control." };
export const viewport: Viewport = { themeColor: "#3b2015", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Self-hosted by Next at build time: no render-blocking request to Google Fonts, and no layout jump.
const display = Fraunces({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display", display: "swap" });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-sans", display: "swap" });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`scroll-smooth ${display.variable} ${sans.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className="antialiased">
        <Providers>
          <MusicKeeper />
          <SiteChrome footer={<SiteFooter credits={credits.photos} />}>{children}</SiteChrome>
        </Providers>
      </body>
    </html>
  );
}
