"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Coins, Layers, LogIn, LogOut, Sparkles } from "lucide-react";
import { signOut } from "@/lib/auth-client";

interface NavbarProps {
  user?: {
    name?: string | null;
    email?: string | null;
    coins: number;
  } | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await signOut();
    router.refresh();
  }

  const navLinks = [
    { href: "/", label: "Beranda", icon: Sparkles },
    { href: "/gacha", label: "Gacha", icon: Sparkles },
    { href: "/inventory", label: "Inventaris", icon: Layers },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-base font-bold tracking-tight text-white"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 text-white shadow">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">AnimeCard Gacha</span>
          </Link>

          <nav className="flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition sm:px-3 ${
                    active
                      ? "bg-white/15 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {user ? (
            <>
              <div className="flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-sm font-semibold text-amber-300">
                <Coins className="h-4 w-4 text-amber-400" />
                <span>{user.coins.toLocaleString("id-ID")}</span>
              </div>
              <span className="hidden text-xs text-slate-400 md:inline">
                {user.name || user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow transition hover:brightness-110"
            >
              <LogIn className="h-3.5 w-3.5" />
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
