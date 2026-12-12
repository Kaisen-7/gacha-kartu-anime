import { Suspense } from "react";
import { LeaderboardTable } from "@/components/gacha/LeaderboardTable";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import { getServerSession } from "@/lib/auth";
import { computeDailyLimitState } from "@/lib/daily-limit";
import {
  queryFollowedPublicProfiles,
  type FollowedPublicProfileDTO,
} from "@/lib/follow";
import {
  getCollectionLeaderboard,
  type CollectionLeaderboardResult,
} from "@/lib/leaderboard";
import { prisma } from "@/lib/prisma";

async function LeaderboardContent() {
  const session = await getServerSession();
  const viewerId = session?.user?.id ?? null;

  let userSummary: NavbarUserSummary | null = null;
  let totalCatalogCards = 120;
  let leaderboard: CollectionLeaderboardResult = {
    entries: [],
    viewerEntry: null,
    totalRankedPlayers: 0,
  };
  let followedProfiles: FollowedPublicProfileDTO[] = [];
  let dbOffline = false;

  try {
    const [user, catalogCount, lb, followed] = await Promise.all([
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
      prisma.card.count(),
      getCollectionLeaderboard({ viewerUserId: viewerId, limit: 50 }),
      viewerId ? queryFollowedPublicProfiles(viewerId) : Promise.resolve([]),
    ]);

    if (catalogCount > 0) {
      totalCatalogCards = catalogCount;
    }
    leaderboard = lb;
    followedProfiles = followed;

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
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Peringkat Kolektor
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Leaderboard diurutkan berdasarkan jumlah kartu unik terbanyak,
            kemudian UR unik, SSR unik, dan total salinan.
          </p>
        </div>

        {dbOffline ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p>
              Koneksi ke server sedang sibuk. Silakan muat ulang halaman
              beberapa saat lagi untuk melihat papan peringkat.
            </p>
            <a
              href="/leaderboard"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-amber-300/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
            >
              Muat Ulang
            </a>
          </div>
        ) : (
          <LeaderboardTable
            entries={leaderboard.entries}
            viewerEntry={leaderboard.viewerEntry}
            totalCatalogCards={totalCatalogCards}
            totalRankedPlayers={leaderboard.totalRankedPlayers}
            followedProfiles={followedProfiles}
            isAuthenticated={Boolean(viewerId)}
          />
        )}
      </main>
    </>
  );
}

export default function LeaderboardPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-12 w-72 animate-pulse rounded-xl bg-slate-900" />
            <div className="mt-6 grid gap-3.5 sm:grid-cols-3">
              <div className="h-36 animate-pulse rounded-2xl bg-slate-900" />
              <div className="h-36 animate-pulse rounded-2xl bg-slate-900" />
              <div className="h-36 animate-pulse rounded-2xl bg-slate-900" />
            </div>
            <div className="mt-6 h-80 animate-pulse rounded-2xl bg-slate-900" />
          </div>
        }
      >
        <LeaderboardContent />
      </Suspense>
    </div>
  );
}
