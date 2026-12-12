import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Rarity } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { buildStartedBannerWhere } from "@/lib/banner-schedule";
import { computeDailyLimitState } from "@/lib/daily-limit";
import type { RarityValue } from "@/lib/gacha-rates";
import { computeLuckStats, type LuckStatsResult } from "@/lib/luck-stats";
import { prisma } from "@/lib/prisma";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import {
  PullHistoryList,
  type PullHistoryEntryDTO,
} from "@/components/gacha/PullHistoryList";

const PAGE_SIZE = 20;
const VALID_RARITIES = new Set<RarityValue>(["UR", "SSR", "SR", "R"]);

interface HistoryPageProps {
  searchParams: Promise<{
    page?: string;
    rarity?: string;
    banner?: string;
  }>;
}

async function HistoryContent({
  searchParams,
}: {
  searchParams: HistoryPageProps["searchParams"];
}) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    redirect("/login?from=history");
  }

  const sp = await searchParams;
  const rawPage = Number(sp.page ?? "1");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const rarityParam =
    sp.rarity && VALID_RARITIES.has(sp.rarity as RarityValue)
      ? (sp.rarity as RarityValue)
      : "ALL";
  const bannerParam = sp.banner && sp.banner !== "ALL" ? sp.banner : "ALL";

  const userId = session.user.id;
  let userSummary: NavbarUserSummary | null = null;
  let banners: Array<{ id: string; title: string }> = [];
  let entries: PullHistoryEntryDTO[] = [];
  let totalPulls = 0;
  let urCount = 0;
  let ssrCount = 0;
  let srCount = 0;
  let uniqueCards = 0;
  let totalCatalogCards = 0;
  let totalFiltered = 0;
  let luckStats: LuckStatsResult = computeLuckStats({
    totalPulls: 0,
    urCount: 0,
    ssrCount: 0,
    srCount: 0,
    urPositions: [],
    topSeries: [],
    topBanners: [],
  });
  let dbOffline = false;

  const now = new Date();
  const whereFilter = {
    userId,
    ...(rarityParam !== "ALL" ? { rarity: rarityParam as Rarity } : {}),
    ...(bannerParam !== "ALL" ? { bannerId: bannerParam } : {}),
  };

  try {
    const [
      user,
      activeBanners,
      historyRows,
      filteredCount,
      allPullsCount,
      allUrCount,
      allSsrCount,
      allSrCount,
      distinctPulledCards,
      catalogCount,
      topSeriesRows,
      topBannerRows,
      urPositionRows,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          name: true,
          email: true,
          dailyPullDate: true,
          dailyPullsUsed: true,
          bonusPulls: true,
          dupePoints: true,
          currentStreak: true,
          longestStreak: true,
          lastStreakDate: true,
        },
      }),
      prisma.banner.findMany({
        where: buildStartedBannerWhere(now),
        orderBy: { startDate: "asc" },
        select: { id: true, title: true },
      }),
      prisma.pullHistory.findMany({
        where: whereFilter,
        include: {
          card: true,
          banner: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.pullHistory.count({ where: whereFilter }),
      prisma.pullHistory.count({ where: { userId } }),
      prisma.pullHistory.count({ where: { userId, rarity: Rarity.UR } }),
      prisma.pullHistory.count({ where: { userId, rarity: Rarity.SSR } }),
      prisma.pullHistory.count({ where: { userId, rarity: Rarity.SR } }),
      prisma.pullHistory.findMany({
        where: { userId },
        select: { cardId: true },
        distinct: ["cardId"],
      }),
      prisma.card.count(),
      prisma.$queryRaw<Array<{ series: string; count: number }>>`
        SELECT c.series, COUNT(ph.id)::int AS count
        FROM "PullHistory" ph
        INNER JOIN "Card" c ON c.id = ph."cardId"
        WHERE ph."userId" = ${userId}
        GROUP BY c.series
        ORDER BY count DESC, c.series ASC
        LIMIT 3
      `,
      prisma.$queryRaw<
        Array<{ bannerId: string; bannerTitle: string; count: number }>
      >`
        SELECT b.id AS "bannerId", b.title AS "bannerTitle", COUNT(ph.id)::int AS count
        FROM "PullHistory" ph
        INNER JOIN "Banner" b ON b.id = ph."bannerId"
        WHERE ph."userId" = ${userId}
        GROUP BY b.id, b.title
        ORDER BY count DESC, b.title ASC
        LIMIT 3
      `,
      prisma.$queryRaw<Array<{ pos: number }>>`
        SELECT numbered.pos::int AS pos
        FROM (
          SELECT
            ph.rarity,
            ROW_NUMBER() OVER (ORDER BY ph."createdAt" ASC, ph.id ASC) AS pos
          FROM "PullHistory" ph
          WHERE ph."userId" = ${userId}
        ) numbered
        WHERE numbered.rarity = 'UR'
        ORDER BY numbered.pos ASC
      `,
    ]);

    if (user) {
      const limit = computeDailyLimitState({
        dailyPullDate: user.dailyPullDate,
        dailyPullsUsed: user.dailyPullsUsed,
        bonusPulls: user.bonusPulls,
        dupePoints: user.dupePoints,
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
        lastStreakDate: user.lastStreakDate,
      });
      userSummary = {
        name: user.name,
        email: user.email,
        dailyRemaining: limit.dailyRemaining,
        dailyLimit: limit.dailyLimit,
        bonusPulls: limit.bonusPulls,
        currentStreak: limit.currentStreak,
      };
    }

    banners = activeBanners;
    totalFiltered = filteredCount;
    totalPulls = allPullsCount;
    urCount = allUrCount;
    ssrCount = allSsrCount;
    srCount = allSrCount;
    uniqueCards = distinctPulledCards.length;
    totalCatalogCards = catalogCount;
    luckStats = computeLuckStats({
      totalPulls: allPullsCount,
      urCount: allUrCount,
      ssrCount: allSsrCount,
      srCount: allSrCount,
      urPositions: urPositionRows.map((row) => Number(row.pos)),
      topSeries: topSeriesRows.map((row) => ({
        series: row.series,
        count: Number(row.count),
      })),
      topBanners: topBannerRows.map((row) => ({
        bannerId: row.bannerId,
        bannerTitle: row.bannerTitle,
        count: Number(row.count),
      })),
    });

    entries = historyRows.map((row) => ({
      id: row.id,
      createdAtIso: row.createdAt.toISOString(),
      bannerId: row.banner.id,
      bannerTitle: row.banner.title,
      card: {
        id: row.card.id,
        name: row.card.name,
        series: row.card.series,
        rarity: row.card.rarity as RarityValue,
        imageUrl: row.card.imageUrl,
        description: row.card.description,
      },
    }));
  } catch {
    dbOffline = true;
  }

  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  return (
    <>
      <Navbar user={userSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Riwayat Pull
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Catatan kronologis seluruh summon Anda dalam zona waktu WIB
            (Asia/Jakarta). Ketuk entri mana saja untuk melihat kartu penuh.
          </p>
        </div>

        {dbOffline ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p>
              Koneksi ke server sedang sibuk. Silakan muat ulang halaman
              beberapa saat lagi untuk melihat riwayat pull Anda.
            </p>
            <a
              href="/history"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-amber-300/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
            >
              Muat Ulang
            </a>
          </div>
        ) : (
          <PullHistoryList
            entries={entries}
            banners={banners}
            stats={{ totalPulls, urCount, ssrCount, srCount, uniqueCards }}
            luckStats={luckStats}
            totalCatalogCards={totalCatalogCards}
            pagination={{
              page: safePage,
              pageSize: PAGE_SIZE,
              totalItems: totalFiltered,
              totalPages,
            }}
            activeFilters={{
              rarity: rarityParam,
              bannerId: bannerParam,
            }}
          />
        )}
      </main>
    </>
  );
}

export default function HistoryPage(props: HistoryPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-12 w-64 animate-pulse rounded-xl bg-slate-900" />
            <div className="mt-6 space-y-3">
              <div className="h-20 animate-pulse rounded-2xl bg-slate-900" />
              <div className="h-20 animate-pulse rounded-2xl bg-slate-900" />
              <div className="h-20 animate-pulse rounded-2xl bg-slate-900" />
            </div>
          </div>
        }
      >
        <HistoryContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
