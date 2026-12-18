import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
import { PwaRegister } from "@/components/ui/PwaRegister";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const cinzel = Cinzel({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "AnimeCard Gacha",
  title: "AnimeCard Gacha — Koleksi Kartu Anime",
  description:
    "Website gacha kartu anime dengan RNG server-side, sistem pity 50/50, animasi summon, dan kartu holografik 3D.",
  appleWebApp: {
    capable: true,
    title: "AnimeGacha",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#020617",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">
        <PwaRegister />
        {children}
        <footer className="border-t border-white/10 bg-slate-950 text-slate-400">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-xs md:flex-row md:items-center md:justify-between">
            <div className="max-w-md space-y-1">
              <p className="font-semibold text-slate-200">
                © 2026 AnimeCard Gacha
              </p>
              <p className="leading-relaxed text-slate-400">
                AnimeCard Gacha — fan project non-komersial. Seluruh karakter
                dan artwork adalah milik pemegang hak cipta masing-masing.
              </p>
            </div>
            <nav
              aria-label="Navigasi footer"
              className="flex flex-wrap items-center gap-x-4 gap-y-0.5 font-medium md:justify-end"
            >
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center px-1 transition hover:text-white md:min-h-[36px]"
              >
                Beranda
              </Link>
              <Link
                href="/gacha"
                className="inline-flex min-h-[44px] items-center px-1 transition hover:text-white md:min-h-[36px]"
              >
                Gacha
              </Link>
              <Link
                href="/inventory"
                className="inline-flex min-h-[44px] items-center px-1 transition hover:text-white md:min-h-[36px]"
              >
                Inventaris
              </Link>
              <Link
                href="/missions"
                className="inline-flex min-h-[44px] items-center px-1 transition hover:text-white md:min-h-[36px]"
              >
                Misi
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex min-h-[44px] items-center px-1 transition hover:text-white md:min-h-[36px]"
              >
                Peringkat
              </Link>
              <Link
                href="/history"
                className="inline-flex min-h-[44px] items-center px-1 transition hover:text-white md:min-h-[36px]"
              >
                Riwayat
              </Link>
              <Link
                href="/privacy"
                className="inline-flex min-h-[44px] items-center px-1 transition hover:text-white md:min-h-[36px]"
              >
                Kebijakan Privasi
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
