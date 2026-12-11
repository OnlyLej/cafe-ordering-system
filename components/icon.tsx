// components/icon.tsx
import {
  AlertTriangle, Ban, Banknote, BarChart3, Bean, Bell, BookOpen, CakeSlice, CalendarDays, Check, ChefHat, Clock, ClipboardList, Coffee, Cookie, CreditCard,
  Croissant, CupSoda, Disc3, Eye, EyeOff, Footprints, Gift, Headphones, Image as ImageIcon, KeyRound, Laptop, LayoutDashboard, ListMusic, Lock, Minus, Monitor, Music,
  Pause, Pencil, PartyPopper, Phone, Play, Plus, Printer, Receipt, Rocket, Search, Settings, ShoppingBag, SkipForward, Sparkles, Sandwich, Star, StickyNote, Trash2,
  Upload, Info, User, UserX, Volume2, VolumeX, Wrench, X, Flame, Hand, Copy, LogOut, TrendingUp, Utensils, Hourglass, type LucideIcon,
} from "lucide-react";

/** One place that decides which icon each name means, so the whole app stays consistent. */
const icons = {
  alert: AlertTriangle, ban: Ban, cash: Banknote, chart: BarChart3, bean: Bean, bell: Bell, book: BookOpen, cake: CakeSlice, calendar: CalendarDays, check: Check,
  chef: ChefHat, clock: Clock, clipboard: ClipboardList, coffee: Coffee, cookie: Cookie, card: CreditCard, croissant: Croissant, cup: CupSoda, disc: Disc3, eye: Eye,
  eyeOff: EyeOff, walk: Footprints, gift: Gift, headphones: Headphones, image: ImageIcon, key: KeyRound, laptop: Laptop, dashboard: LayoutDashboard, playlist: ListMusic,
  lock: Lock, minus: Minus, monitor: Monitor, music: Music, pause: Pause, edit: Pencil, party: PartyPopper, phone: Phone, play: Play, plus: Plus, print: Printer,
  receipt: Receipt, rocket: Rocket, search: Search, settings: Settings, bag: ShoppingBag, skip: SkipForward, sparkles: Sparkles, sandwich: Sandwich, star: Star,
  note: StickyNote, trash: Trash2, upload: Upload, user: User, userX: UserX, volume: Volume2, mute: VolumeX, wrench: Wrench, x: X, flame: Flame, wave: Hand, copy: Copy,
  info: Info, logout: LogOut, trend: TrendingUp, utensils: Utensils, hourglass: Hourglass,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

export function Icon({ name, className = "h-5 w-5", strokeWidth = 2 }: { name: IconName; className?: string; strokeWidth?: number }) {
  const Glyph = icons[name];
  return <Glyph aria-hidden="true" focusable="false" className={`shrink-0 ${className}`} strokeWidth={strokeWidth} />;
}
