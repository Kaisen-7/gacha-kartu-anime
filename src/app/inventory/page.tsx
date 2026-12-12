import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { ProfileShowcaseSettings } from "@/actions/profile";
import { getServerSession } from "@/lib/auth";
import { buildActiveBannerWhere } from "@/lib/banner-schedule";
import { computeDailyLimitState } from "@/lib/daily-limit";
import type { RarityValue } from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";
import {
  evaluateSeriesSets,
  type EvaluatedSeriesSet,
} from "@/lib/series-sets";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import {
  InventoryGrid,
  type CatalogCard,
  type InventoryItem,
} from "@/components/gacha/InventoryGrid";

const RARITY_ORDER: Record<RarityValue, number> = {
  UR: 4,
  SSR: 3,
  SR: 2,
  R: 1,
};

async function InventoryContent() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    redirect("/login?from=inventory");
  }

  const userId = session.user.id;
  const now = new Date();
  let userSummary: NavbarUserSummary | null = null;
  let items: InventoryItem[] = [];
  let catalog: CatalogCard[] = [];
  let ownedQuantities: Record<string, number> = {};
  let seriesSets: EvaluatedSeriesSet[] = [];
  let totalCatalogCards = 120;
  let profileSettings: ProfileShowcaseSettings = {
    userId,
    isProfilePublic: false,
    showcaseCardIds: [],
    profileBio: null,
  };
  let dbOffline = false;

  try {
    const [user, userCards, allCards, seriesSetClaims, activeBannerCards] =
      await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            name: true,
            email: true,
            dailyPullDate: true,
            dailyPullsUsed: true,
            bonusPulls: true,
            dupePoints: true,
            currentStreak: true,
            longestStreak: true,
            lastStreakDate: true,
            isProfilePublic: true,
            showcaseCardIds: true,
            profileBio: true,
          },
        }),
        prisma.userCard.findMany({
          where: { userId },
          include: { card: true },
          orderBy: { obtainedAt: "desc" },
        }),
        prisma.card.findMany({
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            series: true,
            rarity: true,
            imageUrl: true,
            description: true,
            isLimited: true,
          },
        }),
        prisma.userSeriesSetClaim.findMany({
          where: { userId },
          select: { seriesName: true },
        }),
        prisma.bannerCard.findMany({
          where: { banner: buildActiveBannerWhere(now) },
          select: { cardId: true },
        }),
      ]);

    if (allCards.length > 0) {
      totalCatalogCards = allCards.length;
      catalog = allCards.map((c) => ({
        id: c.id,
        name: c.name,
        series: c.series,
        rarity: c.rarity as RarityValue,
        imageUrl: c.imageUrl,
        description: c.description,
        isLimited: c.isLimited,
      }));
      seriesSets = evaluateSeriesSets(
        catalog,
        userCards.map((uc) => uc.cardId),
        seriesSetClaims.map((c) => c.seriesName),
        activeBannerCards.map((b) => b.cardId)
      );
    }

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

      profileSettings = {
        userId: user.id,
        isProfilePublic: user.isProfilePublic,
        showcaseCardIds: user.showcaseCardIds,
        profileBio: user.profileBio,
      };
    }

    ownedQuantities = Object.fromEntries(
      userCards.map((uc) => [uc.cardId, uc.quantity])
    );

    items = userCards
      .map((uc) => ({
        id: uc.id,
        cardId: uc.cardId,
        quantity: uc.quantity,
        obtainedAt: uc.obtainedAt.toISOString(),
        name: uc.card.name,
        series: uc.card.series,
        rarity: uc.card.rarity as RarityValue,
        imageUrl: uc.card.imageUrl,
        description: uc.card.description,
        isLimited: uc.card.isLimited,
      }))
      .sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Inventaris Koleksi
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Lihat seluruh kartu anime yang telah Anda kumpulkan. Ketuk kartu
            untuk preview 3D interaktif atau bagikan koleksi UR/SSR Anda.
          </p>
        </div>

        {dbOffline ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p>
              Koneksi ke server sedang sibuk. Silakan muat ulang halaman
              beberapa saat lagi untuk melihat inventaris koleksi Anda.
            </p>
            <a
              href="/inventory"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-amber-300/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
            >
              Muat Ulang
            </a>
          </div>
        ) : (
          <InventoryGrid
            items={items}
            catalog={catalog}
            ownedQuantities={ownedQuantities}
            totalCatalogCards={totalCatalogCards}
            profileSettings={profileSettings}
            seriesSets={seriesSets}
          />
        )}
      </main>
    </>
  );
}

export default function InventoryPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-12 w-64 animate-pulse rounded-xl bg-slate-900" />
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
            </div>
          </div>
        }
      >
        <InventoryContent />
      </Suspense>
    </div>
  );
}
