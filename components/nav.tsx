// components/nav.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useScroll, useSpring } from "framer-motion";
import AuthButton from "./auth-button";
import { Icon, type IconName } from "./icon";
import { useAuth } from "./providers";
import { useSettings } from "./use-settings";
import { LangToggle, useT } from "./lang";
import { ThemeToggle } from "./theme";
import type { Key } from "@/lib/i18n";

const LABELS: Record<string, Key> = { Menu: "nav.menu", Reserve: "nav.reserve", Songs: "nav.songs", Rewards: "nav.rewards", Me: "nav.me" };

type NavLink = [href: string, label: string, icon: IconName];

const customer: NavLink[] = [["/menu", "Menu", "cake"], ["/reserve", "Reserve", "calendar"], ["/songs", "Songs", "music"], ["/loyalty", "Rewards", "star"], ["/profile", "Me", "user"]];
const staffDesktop: NavLink[] = [...customer, ["/kitchen", "Kitchen", "chef"], ["/floor", "Floor", "clipboard"], ["/pos", "POS", "card"], ["/admin", "Admin", "dashboard"]];
// Six tabs fit on a phone, so staff get the screens they use all shift instead of the customer shortcuts.
const staffMobile: NavLink[] = [["/menu", "Menu", "cake"], ["/songs", "Songs", "music"], ["/kitchen", "Kitchen", "chef"], ["/pos", "POS", "card"], ["/admin", "Admin", "dashboard"], ["/profile", "Me", "user"]];

export default function Nav() {
  const path = usePathname();
  const { isStaff } = useAuth();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  const { settings } = useSettings();
  const { t } = useT();
  const L = (label: string) => (LABELS[label] ? t(LABELS[label]) : label);
  const songs = settings.features.songs;
  const keep = (list: NavLink[]) => list.filter(([href]) => songs || href !== "/songs");
  const desktop = keep(isStaff ? staffDesktop : customer);
  const mobile = keep(isStaff ? staffMobile : customer);
  const name = settings.cafeName;
  const active = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3">
        <nav aria-label="Main" className="glass mx-auto flex max-w-7xl items-center justify-between rounded-2xl px-3 py-2 sm:px-4">
          <Link href="/" aria-label={`${name}, home`} className="group flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
            <motion.span whileHover={{ rotate: -12, scale: 1.1 }} className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-coffee-800 to-coffee-950 text-orange-100 shadow-soft"><Icon name="coffee" className="h-5 w-5" /></motion.span>
            <span className="hidden max-w-[16rem] truncate sm:inline">{name}</span>
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {desktop.map(([href, label]) => (
              <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={`relative rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${active(href) ? "text-coffee-900" : "text-coffee-700 hover:text-coffee-900"}`}>
                {active(href) && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-coffee-100" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative">{L(label)}</span>
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2"><LangToggle className="hidden sm:flex" /><ThemeToggle /><AuthButton /></div>
        </nav>
        <motion.div aria-hidden style={{ scaleX: progress }} className="scroll-progress absolute inset-x-6 bottom-0 h-[3px] rounded-full bg-gradient-to-r from-ember-400 to-ember-600" />
      </header>

      {/* Phone: floating tab bar */}
      <nav aria-label="Quick links" className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-around rounded-2xl p-1.5 md:hidden">
        {mobile.map(([href, label, icon]) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className="relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold">
            {active(href) && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-xl bg-coffee-900" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className={`relative ${active(href) ? "text-white" : "text-coffee-700"}`}><Icon name={icon} className="h-5 w-5" /></span>
            <span className={`relative ${active(href) ? "text-white" : "text-coffee-700"}`}>{L(label)}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
