import type { Metadata } from "next";
import "./globals.css";
import AuthButton from "@/components/auth-button";
import StaffNav from "@/components/staff-nav";
export const metadata: Metadata = { title: "The Daily Grind", description: "Coffee, pastries, and easy cafe ordering." };
const links: [string, string][] = [["/menu", "Menu"], ["/reserve", "Reserve"], ["/loyalty", "Loyalty"], ["/songs", "Songs"], ["/profile", "Profile"]];
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-4 focus:rounded-lg focus:bg-coffee-900 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
        <header className="sticky top-0 z-40 border-b border-coffee-100 bg-white/95 backdrop-blur">
          <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
            <a href="/" className="press flex items-center gap-2 rounded-lg text-lg font-bold tracking-tight text-coffee-900"><span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-xl bg-coffee-900 text-base text-orange-100">&#9749;</span>The Daily Grind</a>
            <div className="hidden items-center gap-1 sm:flex">
              {links.map(([href, label]) => (
                <a key={href} href={href} className="press hit rounded-lg px-3 py-2 text-sm font-semibold text-coffee-700">{label}</a>
              ))}
              <StaffNav />
            </div>
            <div className="flex items-center gap-2"><AuthButton /></div>
          </nav>
          <nav aria-label="Quick actions" className="mx-auto flex max-w-7xl items-center justify-between gap-2 overflow-x-auto px-4 pb-3 sm:hidden">
            {links.map(([href, label]) => <a key={href} href={href} className="press shrink-0 rounded-full bg-coffee-50 px-3 py-2 text-xs font-semibold text-coffee-900">{label}</a>)}
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="mt-16 border-t border-coffee-100 bg-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-coffee-700 sm:grid-cols-3">
            <div><p className="text-base font-bold text-coffee-900">The Daily Grind</p><p className="mt-2">Open daily 7:00&ndash;20:00 &middot; Manila</p></div>
            <div><p className="font-semibold text-coffee-900">Pages</p><ul className="mt-2 space-y-1">{links.map(([href, label]) => <li key={href}><a href={href} className="underline-draw hover:text-coffee-900">{label}</a></li>)}<li><a href="/docs" className="underline-draw hover:text-coffee-900">Help center</a></li></ul></div>
            <div><p className="font-semibold text-coffee-900">For staff</p><p className="mt-2">Use the POS to start reservation orders and the admin panel to manage the menu and music. Staff sign in with a Google account that has the staff or admin role.</p></div>
          </div>
          <div className="border-t border-coffee-100 py-4 text-center text-xs text-coffee-500">&copy; 2026 The Daily Grind &middot; Cash only &middot; Pay at the counter</div>
        </footer>
      </body>
    </html>
  );
}
