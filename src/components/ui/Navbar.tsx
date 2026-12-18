"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Flame,
  History,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Sparkles,
  Target,
  Ticket,
  BarChart3,
  ShieldCheck,
  Trophy,
  Volume2,
  VolumeX,
  X,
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
  isAdmin?: boolean;
}

interface NavbarProps {
  user?: NavbarUserSummary | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isMuted = useSyncExternalStore(
    soundManager.subscribe,
    () => soundManager.isMuted(),
    () => false
  );

  // Kepatuhan React <Activity>: tutup drawer saat rute menjadi hidden atau berubah
  useLayoutEffect(() => {
    return () => {
      setMobileMenuOpen(false);
    };
  }, [pathname]);

  function handleToggleMute() {
    soundManager.toggleMuted();
    soundManager.playClick();
  }

  function handleToggleMobileMenu() {
    soundManager.playClick();
    setMobileMenuOpen((prev) => !prev);
  }

  function handleCloseMobileMenu() {
    setMobileMenuOpen(false);
  }

  async function handleSignOut() {
    setMobileMenuOpen(false);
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
    { href: "/stats", label: "Statistik", icon: BarChart3 },
    ...(user?.isAdmin
      ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#d4af5f]/20 bg-[#07070f]/92 backdrop-blur-xl">
      <BgmController />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-4 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Link
            href="/"
            onClick={handleCloseMobileMenu}
            aria-label="AnimeCard Gacha Beranda"
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-lg text-sm font-bold tracking-tight text-white sm:min-w-0 sm:text-base lg:min-h-[40px]"
          >
            <Image
              src="/logo.png"
              alt="Logo AnimeCard Gacha"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-lg shadow"
              priority
            />
            <span className="hidden truncate sm:inline">
              AnimeCard Gacha
            </span>
          </Link>

          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Navigasi utama"
          >
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                    active
                      ? "border border-white/15 bg-white/15 text-white shadow-sm"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {user && (
            <div
              title="Sisa kuota pull harian (Reset 00:00 WIB)"
              className="flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-200 sm:text-sm"
            >
              <Ticket className="h-3.5 w-3.5 text-sky-400" />
              <span>
                {user.dailyRemaining}/{user.dailyLimit}
              </span>
              <span className="hidden xl:inline">Pull</span>
            </div>
          )}

          {user && user.bonusPulls > 0 && (
            <div
              title="Bonus pull persisten dari konversi duplikat, misi & streak"
              className="hidden items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300 lg:flex"
            >
              <span>+{user.bonusPulls}</span>
              <span className="hidden xl:inline">Bonus</span>
            </div>
          )}

          {user && (user.currentStreak ?? 0) > 0 && (
            <div
              title={`Streak aktif: ${user.currentStreak} hari berturut-turut`}
              className="hidden items-center gap-1 rounded-full border border-orange-400/35 bg-orange-500/15 px-2.5 py-1 text-xs font-bold text-orange-300 lg:flex"
            >
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span>{user.currentStreak}h</span>
            </div>
          )}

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
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white lg:min-h-[40px] lg:min-w-[40px]"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-sky-300" />
            )}
          </button>

          {user ? (
            <>
              <span className="hidden max-w-[120px] truncate text-xs text-slate-300 xl:inline">
                {user.name || user.email}
              </span>

              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar"
                className="hidden min-h-[44px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white sm:inline-flex lg:min-h-[40px]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              onClick={handleCloseMobileMenu}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-indigo-500 px-3.5 py-2 text-xs font-semibold text-white shadow transition hover:brightness-110 lg:min-h-[40px]"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk</span>
            </Link>
          )}

          <button
            type="button"
            onClick={handleToggleMobileMenu}
            aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            data-testid="mobile-menu-toggle"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          data-testid="mobile-menu-drawer"
          className="border-t border-white/10 bg-slate-950/98 px-3 pb-4 pt-3 shadow-2xl lg:hidden"
        >
          <div className="mb-2.5 flex items-center gap-2 px-1 text-sm font-bold tracking-tight text-white sm:hidden">
            <span>AnimeCard Gacha</span>
          </div>

          {user && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs">
              <span className="max-w-[180px] truncate font-medium text-slate-200">
                {user.name || user.email}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {user.bonusPulls > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 font-bold text-amber-300">
                    +{user.bonusPulls} Bonus
                  </span>
                )}
                {(user.currentStreak ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/35 bg-orange-500/15 px-2.5 py-0.5 font-bold text-orange-300">
                    <Flame className="h-3 w-3 text-orange-400" />
                    {user.currentStreak}h Streak
                  </span>
                )}
              </div>
            </div>
          )}

          <nav
            className="grid grid-cols-1 gap-1"
            aria-label="Navigasi utama mobile"
          >
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={handleCloseMobileMenu}
                  className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "border border-white/15 bg-white/15 text-white"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {user && (
            <div className="mt-3 border-t border-white/10 pt-3 sm:hidden">
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
