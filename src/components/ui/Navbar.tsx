"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Flame,
  History,
  Home,
  Layers,
  LogIn,
  LogOut,
  Sparkles,
  Target,
  Ticket,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { soundManager } from "@/lib/sound";
import { BgmController } from "@/components/ui/BgmController";

export interface NavbarUserSummary {
  name?: string | null;
  email?: string | null;
  dailyRemaining: number;
  dailyLimit: number;
  bonusPulls: number;
  currentStreak?: number;
}

interface NavbarProps {
  user?: NavbarUserSummary | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isMuted = useSyncExternalStore(
    soundManager.subscribe,
    () => soundManager.isMuted(),
    () => false
  );

  function handleToggleMute() {
    soundManager.toggleMuted();
    soundManager.playClick();
  }

  async function handleSignOut() {
    await signOut();
    router.refresh();
  }

  const navLinks = [
    { href: "/", label: "Beranda", icon: Home },
    { href: "/gacha", label: "Gacha", icon: Sparkles },
    { href: "/inventory", label: "Inventaris", icon: Layers },
    { href: "/missions", label: "Misi", icon: Target },
    { href: "/leaderboard", label: "Peringkat", icon: Trophy },
    { href: "/history", label: "Riwayat", icon: History },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/85 backdrop-blur-xl">
      <BgmController />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-5">
          <Link
            href="/"
            aria-label="AnimeCard Gacha Beranda"
            className="flex shrink-0 items-center gap-2 text-base font-bold tracking-tight text-white"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 text-white shadow">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="hidden lg:inline">AnimeCard Gacha</span>
          </Link>

          <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Navigasi utama">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition sm:px-2.5 ${
                    active
                      ? "bg-white/15 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden md:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? "Aktifkan suara" : "Matikan suara"}
            aria-pressed={isMuted}
            title={
              isMuted
                ? "Suara nonaktif (klik untuk aktifkan)"
                : "Suara aktif (klik untuk bisukan)"
            }
            data-testid="sound-mute-toggle"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-sky-300" />
            )}
          </button>

          {user ? (
            <>
              <div
                title="Sisa kuota pull harian (Reset 00:00 WIB)"
                className="flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-200 sm:text-sm"
              >
                <Ticket className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  {user.dailyRemaining}/{user.dailyLimit}
                </span>
                <span className="hidden sm:inline">Pull</span>
              </div>

              {user.bonusPulls > 0 && (
                <div
                  title="Bonus pull persisten dari konversi duplikat & streak"
                  className="flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300"
                >
                  <span>+{user.bonusPulls}</span>
                  <span className="hidden sm:inline">Bonus</span>
                </div>
              )}

              {(user.currentStreak ?? 0) > 0 && (
                <div
                  title={`Streak aktif: ${user.currentStreak} hari berturut-turut`}
                  className="hidden items-center gap-1 rounded-full border border-orange-400/35 bg-orange-500/15 px-2.5 py-1 text-xs font-bold text-orange-300 md:flex"
                >
                  <Flame className="h-3.5 w-3.5 text-orange-400" />
                  <span>{user.currentStreak}h</span>
                </div>
              )}

              <span className="hidden max-w-[130px] truncate text-xs text-slate-400 lg:inline">
                {user.name || user.email}
              </span>

              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-indigo-500 px-3 py-1.5 text-xs font-semibold text-white shadow transition hover:brightness-110"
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
