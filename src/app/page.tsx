import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Layers, LogIn, ShieldCheck, Sparkles } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/ui/Navbar";

async function HomeContent() {
  const session = await getServerSession();
  const userId = session?.user?.id ?? null;

  let userSummary: {
    name?: string | null;
    email?: string | null;
    coins: number;
  } | null = null;

  let activeBanner: {
    id: string;
    title: string;
    imageUrl: string;
    costPerPull: number;
  } | null = null;

  try {
    const [banner, user] = await Promise.all([
      prisma.banner.findFirst({
        where: { isActive: true },
        orderBy: { startDate: "desc" },
        select: {
          id: true,
          title: true,
          imageUrl: true,
          costPerPull: true,
        },
      }),
      userId
        ? prisma.user.findUnique({
            where: { id: userId },
            select: { name: true, email: true, coins: true },
          })
        : Promise.resolve(null),
    ]);

    activeBanner = banner;
    userSummary = user;
  } catch {
    // Tetap tampilkan landing page bila DB belum terhubung/di-seed
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="relative flex-1 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(244,63,94,0.16),_transparent_45%),radial-gradient(circle_at_bottom_right,_rgba(99,102,241,0.18),_transparent_45%)]" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Server-Side RNG & Holografik 3D
            </span>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Gacha Kartu Anime & Koleksi Karakter Favoritmu
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              Lakukan summon 1x atau 10x dengan sistem Soft & Hard Pity
              transparan, garansi 50/50 Rate Up, animasi flip kartu 3D, serta
              efek kilau holografik khusus kartu SSR dan UR.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href="/gacha"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25 transition hover:brightness-110"
              >
                <Sparkles className="h-4 w-4" />
                Mulai Summon
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/inventory"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Layers className="h-4 w-4 text-indigo-300" />
                Lihat Inventaris
              </Link>

              {!userId && (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-5 py-3.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
                >
                  <LogIn className="h-4 w-4" />
                  Masuk (Bonus 1.600 Koin)
                </Link>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 text-xs text-slate-300">
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="font-bold text-white">Modal Awal</p>
                <p className="mt-0.5 text-amber-300">1.600 Koin (10-Pull)</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="font-bold text-white">Hard Pity</p>
                <p className="mt-0.5 text-rose-300">Pull ke-90 Pasti UR</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="font-bold text-white">Anti-Tamper</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Transaksi DB
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-2xl backdrop-blur">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
              {activeBanner ? "Banner Aktif Sekarang" : "Pratinjau Banner"}
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">
              {activeBanner?.title ?? "Beyond Journey's End — Frieren Rate Up"}
            </h2>

            <div className="mt-4 flex items-center gap-5">
              <div className="relative h-48 w-32 shrink-0 overflow-hidden rounded-2xl border border-white/15 shadow-lg">
                <Image
                  src={activeBanner?.imageUrl ?? "/cards/banner-frieren.jpg"}
                  alt={
                    activeBanner?.title ??
                    "Beyond Journey's End — Frieren Rate Up"
                  }
                  fill
                  sizes="128px"
                  className="object-cover"
                />
              </div>
              <div className="space-y-3 text-sm text-slate-300">
                <p>
                  Dapatkan kartu <strong>UR Frieren</strong> beserta karakter
                  dari Jujutsu Kaisen, Solo Leveling, dan Chainsaw Man.
                </p>
                <p className="text-xs text-amber-300">
                  Biaya: {activeBanner?.costPerPull ?? 160} Koin / pull
                </p>
                <Link
                  href="/gacha"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white underline decoration-rose-400 underline-offset-4 hover:text-rose-300"
                >
                  Buka halaman banner <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <div className="h-96 animate-pulse rounded-3xl bg-slate-900" />
          </div>
        }
      >
        <HomeContent />
      </Suspense>
    </div>
  );
}
