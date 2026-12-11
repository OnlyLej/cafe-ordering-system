// components/auth-button.tsx
"use client";
import { Icon } from "./icon";
import { useAuth } from "./providers";

export default function AuthButton({ compact = false }: { compact?: boolean }) {
  const { user, loading, signIn, signOut, role } = useAuth();
  if (loading) return <span className="skeleton inline-block h-10 w-28" />;
  if (user) {
    const initial = (user.displayName ?? user.email ?? "?").slice(0, 1).toUpperCase();
    return (
      <div className="flex items-center gap-2">
        {user.photoURL
                    ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded-full border-2 border-white object-cover shadow-soft" />
          : <span className="grid h-9 w-9 place-items-center rounded-full bg-coffee-900 text-sm font-bold text-white">{initial}</span>}
        {!compact && <div className="hidden leading-tight lg:block"><p className="max-w-[120px] truncate text-xs font-bold">{user.displayName ?? user.email}</p>{role !== "customer" && <p className="text-[10px] font-bold uppercase tracking-wider text-ember-600">{role}</p>}</div>}
        <button type="button" className="btn-ghost btn-sm" onClick={() => void signOut()}><Icon name="logout" className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span><span className="sr-only sm:hidden">Sign out</span></button>
      </div>
    );
  }
  return <button type="button" className="btn-ember btn-sm !px-4 !py-2.5" onClick={() => void signIn()}>Sign in</button>;
}
