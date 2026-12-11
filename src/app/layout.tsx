import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AnimeCard Gacha — Koleksi Kartu Anime",
  description:
    "Website gacha kartu anime dengan RNG server-side, sistem pity 50/50, animasi summon, dan kartu holografik 3D.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">
        {children}
        <footer className="border-t border-white/10 bg-slate-950 text-slate-400">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold text-slate-300">
                © 2026 AnimeCard Gacha
              </p>
              <p className="max-w-xl leading-relaxed text-slate-400">
                AnimeCard Gacha — fan project non-komersial. Seluruh karakter
                dan artwork adalah milik pemegang hak cipta masing-masing.
              </p>
            </div>
            <nav
              aria-label="Navigasi footer"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium"
            >
              <Link href="/" className="transition hover:text-white">
                Beranda
              </Link>
              <Link href="/gacha" className="transition hover:text-white">
                Gacha
              </Link>
              <Link href="/inventory" className="transition hover:text-white">
                Inventaris
              </Link>
              <Link href="/missions" className="transition hover:text-white">
                Misi
              </Link>
              <Link href="/leaderboard" className="transition hover:text-white">
                Peringkat
              </Link>
              <Link href="/history" className="transition hover:text-white">
                Riwayat
              </Link>
              <Link href="/privacy" className="transition hover:text-white">
                Kebijakan Privasi
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
