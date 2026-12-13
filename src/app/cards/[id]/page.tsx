import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, FileQuestion, Layers } from "lucide-react";
import {
  CardDetailView,
  type CardDetailData,
} from "@/components/gacha/CardDetailView";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import { getServerSession } from "@/lib/auth";
import {
  getFeaturedUrIds,
  isEternalLegendsBanner,
} from "@/lib/banner-rotation";
import { buildActiveBannerWhere } from "@/lib/banner-schedule";
import { computeDailyLimitState } from "@/lib/daily-limit";
import type { RarityValue } from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";

interface CardDetailPageProps {
  params: Promise<{ id: string }>;
}

async function CardDetailContent({
  params,
}: {
  params: CardDetailPageProps["params"];
}) {
  const { id } = await params;
  const session = await getServerSession();
  const viewerId = session?.user?.id ?? null;
  const now = new Date();

  let viewerSummary: NavbarUserSummary | null = null;
  let notFound = false;
  let cardData: CardDetailData | null = null;
  let dbOffline = false;

  try {
    const [viewerUser, card, ownerCount, totalUsers, viewerOwned] =
      await Promise.all([
        viewerId
          ? prisma.user.findUnique({
              where: { id: viewerId },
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
            })
          : Promise.resolve(null),
        prisma.card.findUnique({
          where: { id },
          select: {
            id: true,
            name: true,
            series: true,
            rarity: true,
            imageUrl: true,
            description: true,
            isLimited: true,
            banners: {
              where: {
                banner: buildActiveBannerWhere(now),
              },
              select: {
                isRateUp: true,
                banner: {
                  select: {
                    id: true,
                    title: true,
                    endDate: true,
                  },
                },
              },
            },
          },
        }),
        prisma.userCard.count({ where: { cardId: id } }),
        prisma.user.count(),
        viewerId
          ? prisma.userCard.findUnique({
              where: {
                userId_cardId: {
                  userId: viewerId,
                  cardId: id,
                },
              },
              select: {
                quantity: true,
                obtainedAt: true,
              },
            })
          : Promise.resolve(null),
      ]);

    if (viewerUser) {
      const limit = computeDailyLimitState({
        dailyPullDate: viewerUser.dailyPullDate,
        dailyPullsUsed: viewerUser.dailyPullsUsed,
        bonusPulls: viewerUser.bonusPulls,
        dupePoints: viewerUser.dupePoints,
        currentStreak: viewerUser.currentStreak,
        longestStreak: viewerUser.longestStreak,
        lastStreakDate: viewerUser.lastStreakDate,
      });
      viewerSummary = {
        name: viewerUser.name,
        email: viewerUser.email,
        dailyRemaining: limit.dailyRemaining,
        dailyLimit: limit.dailyLimit,
        bonusPulls: limit.bonusPulls,
        currentStreak: limit.currentStreak,
      };
    }

    if (!card) {
      notFound = true;
    } else {
      const relatedRows = await prisma.card.findMany({
        where: {
          series: card.series,
          id: { not: card.id },
        },
        take: 8,
        select: {
          id: true,
          name: true,
          series: true,
          rarity: true,
          imageUrl: true,
          description: true,
        },
      });

      const featuredUrSet = new Set(getFeaturedUrIds(now));
      cardData = {
        id: card.id,
        name: card.name,
        series: card.series,
        rarity: card.rarity as RarityValue,
        imageUrl: card.imageUrl,
        description: card.description,
        isLimited: card.isLimited,
        activeBanners: card.banners.map((bc) => ({
          id: bc.banner.id,
          title: bc.banner.title,
          isRateUp: isEternalLegendsBanner(bc.banner.id)
            ? featuredUrSet.has(card.id)
            : bc.isRateUp,
          isEvent: Boolean(bc.banner.endDate),
        })),
        ownerCount,
        totalUsers,
        relatedCards: relatedRows.map((row) => ({
          id: row.id,
          name: row.name,
          series: row.series,
          rarity: row.rarity as RarityValue,
          imageUrl: row.imageUrl,
          description: row.description,
        })),
        viewerOwnership: {
          isLoggedIn: Boolean(viewerId),
          quantity: viewerOwned?.quantity ?? 0,
          obtainedAtIso: viewerOwned ? viewerOwned.obtainedAt.toISOString() : null,
        },
      };
    }
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={viewerSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/inventory"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-white sm:min-h-[38px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Inventaris &amp; Katalog
          </Link>
        </div>

        {dbOffline ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p>
              Koneksi ke server sedang sibuk. Silakan muat ulang halaman
              beberapa saat lagi untuk melihat detail kartu.
            </p>
            <a
              href={`/cards/${encodeURIComponent(id)}`}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-amber-300/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
            >
              Muat Ulang
            </a>
          </div>
        ) : notFound ? (
          <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-white/10 bg-slate-900/75 p-10 text-center">
            <FileQuestion className="mb-3 h-10 w-10 text-slate-400" />
            <h1 className="text-xl font-bold text-white">
              Kartu Tidak Ditemukan
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Kartu karakter dengan ID tersebut tidak tersedia dalam katalog
              saat ini.
            </p>
            <Link
              href="/inventory"
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              <Layers className="h-4 w-4" />
              Buka Katalog Kartu
            </Link>
          </div>
        ) : cardData ? (
          <CardDetailView card={cardData} />
        ) : null}
      </main>
    </>
  );
}

export default function CardDetailPage({ params }: CardDetailPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
              <div className="aspect-[2/3] animate-pulse rounded-3xl bg-slate-900" />
              <div className="space-y-4">
                <div className="h-12 w-2/3 animate-pulse rounded-2xl bg-slate-900" />
                <div className="h-28 animate-pulse rounded-2xl bg-slate-900" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="h-28 animate-pulse rounded-2xl bg-slate-900" />
                  <div className="h-28 animate-pulse rounded-2xl bg-slate-900" />
                </div>
              </div>
            </div>
          </div>
        }
      >
        <CardDetailContent params={params} />
      </Suspense>
    </div>
  );
}
