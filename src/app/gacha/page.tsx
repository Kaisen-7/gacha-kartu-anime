import { Suspense } from "react";
import { getServerSession } from "@/lib/auth";
import {
  ETERNAL_LEGENDS_BANNER_ID,
  getRotationInfo,
  isEternalLegendsBanner,
} from "@/lib/banner-rotation";
import {
  buildActiveBannerWhere,
  buildUpcomingBannerWhere,
} from "@/lib/banner-schedule";
import { computeDailyLimitState, type DailyLimitSnapshot } from "@/lib/daily-limit";
import type { RarityValue } from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import {
  BannerView,
  type BannerItem,
  type BannerPityState,
  type UpcomingBannerItem,
} from "@/components/gacha/BannerView";

const FALLBACK_BANNERS: BannerItem[] = [
  {
    id: ETERNAL_LEGENDS_BANNER_ID,
    title: "Eternal Legends — Featured UR Rotasi 3 Hari",
    imageUrl: "/cards/banner-eternal-legends.jpg",
    endDateIso: null,
    cards: [
      {
        id: "card-frieren-ur",
        name: "Frieren",
        series: "Frieren: Beyond Journey's End",
        rarity: "UR",
        imageUrl: "/cards/frieren-ur.jpg",
        description:
          "Penyihir elf dari Party Pahlawan yang menjelajah untuk memahami hati manusia.",
        isLimited: true,
        isRateUp: true,
      },
      {
        id: "card-gojo-ur",
        name: "Satoru Gojo",
        series: "Jujutsu Kaisen",
        rarity: "UR",
        imageUrl: "/cards/gojo-ur.jpg",
        description:
          "Penyihir jujutsu terkuat pemilik Limitless dan Six Eyes.",
        isLimited: true,
        isRateUp: true,
      },
      {
        id: "card-sukuna-ur",
        name: "Ryomen Sukuna",
        series: "Jujutsu Kaisen",
        rarity: "UR",
        imageUrl: "/cards/sukuna-ur.jpg",
        description:
          "Raja Kutukan legendaris dengan Malevolent Shrine yang menghancurkan segalanya.",
        isLimited: true,
        isRateUp: true,
      },
      {
        id: "card-levi-ur",
        name: "Levi Ackerman",
        series: "Attack on Titan",
        rarity: "UR",
        imageUrl: "/cards/levi-ur.jpg",
        description:
          "Kapten Pasukan Pengintai dan prajurit terkuat umat manusia dengan manuver ODM kilat.",
        isLimited: true,
        isRateUp: true,
      },
      {
        id: "card-luffy-ur",
        name: "Monkey D. Luffy",
        series: "One Piece",
        rarity: "UR",
        imageUrl: "/cards/luffy-ur.jpg",
        description:
          "Kapten Bajak Laut Topi Jerami yang bertarung menuju puncak Raja Bajak Laut.",
        isLimited: true,
        isRateUp: false,
      },
    ],
  },
];

async function queryWithSingleRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 250));
    return await fn();
  }
}

async function GachaContent({ searchParams }: { searchParams: Promise<{ banner?: string }> }) {
  const { banner: initialBannerId } = await searchParams;
  const session = await getServerSession();
  const userId = session?.user?.id ?? null;

  let dbOffline = false;
  let userSummary: NavbarUserSummary | null = null;
  let limitState: DailyLimitSnapshot | null = null;
  const now = new Date();
  const rotationInfo = getRotationInfo(now);
  const featuredUrSet = new Set(rotationInfo.featuredIds);
  const eternalNextRotationLabel = `Rotasi berikutnya: ${rotationInfo.nextRotationWibLabel}`;

  let bannersData: BannerItem[] = FALLBACK_BANNERS.map((b) =>
    isEternalLegendsBanner(b.id)
      ? {
          ...b,
          nextRotationLabel: eternalNextRotationLabel,
          cards: b.cards.map((c) => ({
            ...c,
            isRateUp: featuredUrSet.has(c.id),
          })),
        }
      : b
  );
  let upcomingBannersData: UpcomingBannerItem[] = [];
  const pityByBanner: Record<string, BannerPityState> = {};

  try {
    const [activeBanners, upcomingBanners, user, pities] =
      await queryWithSingleRetry(() =>
        Promise.all([
          prisma.banner.findMany({
            where: buildActiveBannerWhere(now),
            orderBy: [{ endDate: "asc" }, { startDate: "asc" }],
            include: {
              cards: {
                include: { card: true },
              },
            },
          }),
          prisma.banner.findMany({
            where: buildUpcomingBannerWhere(now),
            orderBy: { startDate: "asc" },
            take: 2,
            select: {
              id: true,
              title: true,
              imageUrl: true,
              startDate: true,
              endDate: true,
              cards: {
                where: { isRateUp: true },
                select: {
                  card: {
                    select: { name: true },
                  },
                },
              },
            },
          }),
          userId
            ? prisma.user.findUnique({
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
                isAdmin: true,
                },
              })
            : Promise.resolve(null),
          userId
            ? prisma.pityTracker.findMany({
                where: { userId },
                select: {
                  bannerId: true,
                  pityCount: true,
                  isGuaranteed: true,
                  sparkTargetCardId: true,
                  sparkPoints: true,
                },
              })
            : Promise.resolve([]),
        ])
      );

    if (activeBanners.length > 0) {
      bannersData = activeBanners.map((b) => {
        const isEternal = isEternalLegendsBanner(b.id);
        return {
          id: b.id,
          title: b.title,
          imageUrl: b.imageUrl,
          endDateIso: b.endDate ? b.endDate.toISOString() : null,
          nextRotationLabel: isEternal ? eternalNextRotationLabel : null,
          cards: b.cards.map((bc) => ({
            id: bc.card.id,
            name: bc.card.name,
            series: bc.card.series,
            rarity: bc.card.rarity as RarityValue,
            imageUrl: bc.card.imageUrl,
            description: bc.card.description,
            isLimited: bc.card.isLimited,
            isRateUp: isEternal
              ? featuredUrSet.has(bc.card.id)
              : bc.isRateUp,
          })),
        };
      });
    } else {
      dbOffline = true;
    }

    upcomingBannersData = upcomingBanners.map((b) => ({
      id: b.id,
      title: b.title,
      imageUrl: b.imageUrl,
      startDateIso: b.startDate.toISOString(),
      endDateIso: b.endDate ? b.endDate.toISOString() : null,
      rateUpNames: b.cards.map((bc) => bc.card.name),
    }));

    if (user) {
      limitState = computeDailyLimitState({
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
        dailyRemaining: limitState.dailyRemaining,
        dailyLimit: limitState.dailyLimit,
        bonusPulls: limitState.bonusPulls,
        currentStreak: limitState.currentStreak,
        isAdmin: user.isAdmin,
      };
    }

    for (const p of pities) {
      pityByBanner[p.bannerId] = {
        pityCount: p.pityCount,
        isGuaranteed: p.isGuaranteed,
        sparkTargetCardId: p.sparkTargetCardId,
        sparkPoints: p.sparkPoints,
      };
    }
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="flex-1">
        <BannerView
          banners={bannersData}
          upcomingBanners={upcomingBannersData}
          initialPityByBanner={pityByBanner}
          initialLimitState={limitState}
          isLoggedIn={Boolean(userId)}
          dbOffline={dbOffline}
          initialBannerId={initialBannerId}
        />
      </main>
    </>
  );
}

export default function GachaPage({
  searchParams,
}: {
  searchParams: Promise<{ banner?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-14 animate-pulse rounded-2xl bg-slate-900" />
            <div className="mt-6 h-[460px] animate-pulse rounded-3xl bg-slate-900" />
          </div>
        }
      >
        <GachaContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
