import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getServerSession } from "@/lib/auth";
import { HARD_PITY } from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/ui/Navbar";

export const metadata = { title: "Statistik Pemain — Gacha Kartu Anime" };

const RARITY_STYLE: Record<string, string> = {
  UR: "border-rose-400/50 bg-rose-500/15 text-rose-200",
  SSR: "border-amber-400/50 bg-amber-500/15 text-amber-200",
  SR: "border-purple-400/50 bg-purple-500/15 text-purple-200",
  R: "border-sky-400/50 bg-sky-500/15 text-sky-200",
};

async function StatsContent() {
  const session = await getServerSession();
  const userId = session?.user?.id;
  if (!userId) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-white">Statistik Pemain</h1>
        <p className="mt-3 text-sm text-slate-400">
          Masuk dengan Google untuk melihat statistik pull dan koleksimu.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 text-sm font-bold text-white"
        >
          Masuk dengan Google
        </Link>
      </main>
    );
  }

  const [user, totalCards, inventory, pullsByRarity, pities, recentUr] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          name: true,
          bonusPulls: true,
          dupePoints: true,
          currentStreak: true,
          longestStreak: true,
        },
      }),
      prisma.card.count(),
      prisma.userCard.findMany({
        where: { userId },
        select: { quantity: true, card: { select: { rarity: true } } },
      }),
      prisma.pullHistory.groupBy({
        by: ["rarity"],
        where: { userId },
        _count: { _all: true },
      }),
      prisma.pityTracker.findMany({
        where: { userId },
        select: {
          pityCount: true,
          isGuaranteed: true,
          sparkPoints: true,
          banner: { select: { title: true, isActive: true } },
        },
        orderBy: { pityCount: "desc" },
      }),
      prisma.pullHistory.findMany({
        where: { userId, rarity: "UR" },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: {
          createdAt: true,
          card: { select: { name: true, imageUrl: true } },
        },
      }),
    ]);

  const totalPulls = pullsByRarity.reduce((n, r) => n + r._count._all, 0);
  const ownedUnique = inventory.length;
  const collectionPct =
    totalCards > 0 ? Math.round((ownedUnique / totalCards) * 100) : 0;
  const byRarity = ["UR", "SSR", "SR", "R"].map((rarity) => ({
    rarity,
    pulls: pullsByRarity.find((r) => r.rarity === rarity)?._count._all ?? 0,
    owned: inventory.filter((i) => i.card.rarity === rarity).length,
  }));

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-extrabold text-white">
          Statistik {user?.name ?? "Pemain"}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Rekap pull, koleksi, dan pity di semua banner.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Total Pull", totalPulls],
          ["Koleksi", `${ownedUnique}/${totalCards} (${collectionPct}%)`],
          ["Streak", `${user?.currentStreak ?? 0} hari`],
          ["Bonus Pull", user?.bonusPulls ?? 0],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-white/10 bg-slate-900/80 p-4"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {label}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-white">{value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-white">Per Rarity</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {byRarity.map(({ rarity, pulls, owned }) => (
            <div
              key={rarity}
              className={`rounded-xl border p-3 ${RARITY_STYLE[rarity]}`}
            >
              <p className="text-sm font-extrabold">{rarity}</p>
              <p className="mt-1 text-xs opacity-90">
                {pulls} pull · {owned} kartu unik
                {totalPulls > 0
                  ? ` · ${((pulls / totalPulls) * 100).toFixed(1)}%`
                  : ""}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Streak terpanjang {user?.longestStreak ?? 0} hari · poin duplikat{" "}
          {user?.dupePoints ?? 0}
        </p>
      </section>

      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-white">Pity per Banner</h2>
        {pities.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">
            Belum ada pity tercatat — summon pertamamu menunggu.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {pities.map((p, i) => (
              <div key={i}>
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">
                    {p.banner.title.split("—")[0]?.trim()}
                    {!p.banner.isActive && (
                      <span className="ml-2 text-slate-500">(berakhir)</span>
                    )}
                  </span>
                  <span className="text-slate-400">
                    pity {p.pityCount}/{HARD_PITY}
                    {p.isGuaranteed ? " · UR berikutnya dijamin rate-up" : ""}
                    {p.sparkPoints > 0 ? ` · spark ${p.sparkPoints}/300` : ""}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                    style={{
                      width: `${Math.min(100, (p.pityCount / HARD_PITY) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {recentUr.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5">
          <h2 className="text-lg font-bold text-white">UR Terakhir Didapat</h2>
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {recentUr.map((r, i) => (
              <figure key={i} className="text-center">
                <Image
                  src={r.card.imageUrl}
                  alt={r.card.name}
                  width={160}
                  height={240}
                  className="aspect-[2/3] w-full rounded-xl border border-rose-400/40 object-cover"
                />
                <figcaption className="mt-1.5 truncate text-xs font-semibold text-white">
                  {r.card.name}
                </figcaption>
                <p className="text-[11px] text-slate-500">
                  {new Intl.DateTimeFormat("id-ID", {
                    timeZone: "Asia/Jakarta",
                    day: "numeric",
                    month: "short",
                  }).format(r.createdAt)}
                </p>
              </figure>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

export default function StatsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Navbar user={null} />
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-40 animate-pulse rounded-2xl bg-slate-900" />
          </div>
        }
      >
        <StatsContent />
      </Suspense>
    </div>
  );
}
