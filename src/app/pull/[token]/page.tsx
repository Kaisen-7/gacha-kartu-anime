import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Link2Off, Sparkles } from "lucide-react";
import {
  SharedPullView,
  type SharedPullCardDTO,
  type SharedPullData,
} from "@/components/gacha/SharedPullView";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import { getServerSession } from "@/lib/auth";
import { computeDailyLimitState } from "@/lib/daily-limit";
import type { RarityValue } from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";

interface SharedPullPageProps {
  params: Promise<{ token: string }>;
}

async function SharedPullContent({
  params,
}: {
  params: SharedPullPageProps["params"];
}) {
  const { token } = await params;
  const session = await getServerSession();
  const viewerId = session?.user?.id ?? null;

  let viewerSummary: NavbarUserSummary | null = null;
  let unavailable = false;
  let isOwner = false;
  let sharedPullData: SharedPullData | null = null;
  let dbOffline = false;

  try {
    const [viewerUser, sharedPull] = await Promise.all([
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
      prisma.sharedPull.findUnique({
        where: { token },
        select: {
          token: true,
          userId: true,
          cardIds: true,
          isRevoked: true,
          pulledAt: true,
          user: {
            select: {
              id: true,
              name: true,
              image: true,
            },
          },
          banner: {
            select: {
              title: true,
            },
          },
        },
      }),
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

    if (!sharedPull || sharedPull.isRevoked) {
      unavailable = true;
    } else {
      isOwner = viewerId === sharedPull.userId;
      const uniqueCardIds = Array.from(new Set(sharedPull.cardIds));
      const dbCards = await prisma.card.findMany({
        where: { id: { in: uniqueCardIds } },
        select: {
          id: true,
          name: true,
          series: true,
          rarity: true,
          imageUrl: true,
          description: true,
        },
      });
      const cardById = new Map<string, SharedPullCardDTO>();
      for (const card of dbCards) {
        cardById.set(card.id, {
          id: card.id,
          name: card.name,
          series: card.series,
          rarity: card.rarity as RarityValue,
          imageUrl: card.imageUrl,
          description: card.description,
        });
      }

      const orderedCards: SharedPullCardDTO[] = [];
      for (const cardId of sharedPull.cardIds) {
        const found = cardById.get(cardId);
        if (found) orderedCards.push(found);
      }

      const cleanName = sharedPull.user.name?.trim();
      const ownerDisplayName =
        cleanName && cleanName.length > 0
          ? cleanName
          : `Kolektor #${sharedPull.user.id.slice(-4).toUpperCase()}`;

      sharedPullData = {
        token: sharedPull.token,
        ownerDisplayName,
        bannerTitle: sharedPull.banner.title,
        pulledAtIso: sharedPull.pulledAt.toISOString(),
        cards: orderedCards,
      };
    }
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={viewerSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-5">
          <Link
            href="/gacha"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-white sm:min-h-[38px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Halaman Gacha
          </Link>
        </div>

        {dbOffline ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p>
              Koneksi ke server sedang sibuk. Silakan muat ulang halaman
              beberapa saat lagi untuk melihat hasil pull ini.
            </p>
            <a
              href={`/pull/${encodeURIComponent(token)}`}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-amber-300/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
            >
              Muat Ulang
            </a>
          </div>
        ) : unavailable ? (
          <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-white/10 bg-slate-900/75 p-10 text-center">
            <Link2Off className="mb-3 h-10 w-10 text-slate-400" />
            <h1 className="text-xl font-bold text-white">
              Tautan Hasil Pull Tidak Tersedia
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Tautan hasil pull ini tidak ditemukan atau telah dicabut oleh
              pemiliknya.
            </p>
            <Link
              href="/gacha"
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              Coba Summon di AnimeCard Gacha
            </Link>
          </div>
        ) : sharedPullData ? (
          <SharedPullView sharedPull={sharedPullData} isOwner={isOwner} />
        ) : null}
      </main>
    </>
  );
}

export default function SharedPullPage({ params }: SharedPullPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-36 animate-pulse rounded-3xl bg-slate-900" />
            <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
            </div>
          </div>
        }
      >
        <SharedPullContent params={params} />
      </Suspense>
    </div>
  );
}
