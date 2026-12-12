import { Suspense } from "react";
import { redirect } from "next/navigation";
import { loadUserMissionMetrics } from "@/actions/missions";
import { MissionsView } from "@/components/gacha/MissionsView";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import { getServerSession } from "@/lib/auth";
import { computeDailyLimitState, getWibDateKey } from "@/lib/daily-limit";
import {
  evaluateLoginCalendarState,
  type EvaluatedLoginCalendarState,
} from "@/lib/login-calendar";
import {
  evaluateMissionProgress,
  type EvaluatedMissionItem,
  type MissionProgressMetrics,
} from "@/lib/missions";
import { prisma } from "@/lib/prisma";

async function MissionsContent() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    redirect("/login?from=missions");
  }

  const userId = session.user.id;
  const now = new Date();
  const wibDateKey = getWibDateKey(now);

  let userSummary: NavbarUserSummary | null = null;
  let dailyRemaining = 0;
  let bonusPulls = 0;
  let dailyMissions: EvaluatedMissionItem[] = [];
  let achievements: EvaluatedMissionItem[] = [];
  let loginCalendar: EvaluatedLoginCalendarState = evaluateLoginCalendarState(
    [],
    wibDateKey
  );
  let metrics: MissionProgressMetrics = {
    dailyPulls: 0,
    totalPulls: 0,
    uniqueCards: 0,
    uniqueSsr: 0,
    uniqueUr: 0,
    longestStreak: 0,
  };
  let dbOffline = false;

  try {
    const [user, dailyClaims, achievementClaims, loginCalendarClaims] =
      await Promise.all([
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
        prisma.userDailyMissionClaim.findMany({
          where: { userId, wibDateKey },
          select: { missionId: true },
        }),
        prisma.userAchievementClaim.findMany({
          where: { userId },
          select: { achievementId: true },
        }),
        prisma.userLoginCalendarClaim.findMany({
          where: { userId },
          select: {
            cycleNumber: true,
            dayIndex: true,
            wibDateKey: true,
            rewardPulls: true,
          },
        }),
      ]);

    loginCalendar = evaluateLoginCalendarState(loginCalendarClaims, wibDateKey);

    let longestStreak = 0;
    if (user) {
      const limit = computeDailyLimitState({
        dailyPullDate: user.dailyPullDate,
        dailyPullsUsed: user.dailyPullsUsed,
        bonusPulls: user.bonusPulls,
        dupePoints: user.dupePoints,
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
        lastStreakDate: user.lastStreakDate,
        now,
      });

      dailyRemaining = limit.dailyRemaining;
      bonusPulls = limit.bonusPulls;
      longestStreak = limit.longestStreak;

      userSummary = {
        name: user.name,
        email: user.email,
        dailyRemaining: limit.dailyRemaining,
        dailyLimit: limit.dailyLimit,
        bonusPulls: limit.bonusPulls,
        currentStreak: limit.currentStreak,
      };
    }

    metrics = await loadUserMissionMetrics(userId, longestStreak, now);
    const evaluated = evaluateMissionProgress({
      metrics,
      claimedDailyIds: dailyClaims.map((c) => c.missionId),
      claimedAchievementIds: achievementClaims.map((c) => c.achievementId),
    });
    dailyMissions = evaluated.dailyMissions;
    achievements = evaluated.achievements;
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Misi Harian &amp; Achievement
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Selesaikan misi pull harian (reset 00:00 WIB) dan achievement
            koleksi untuk mendapatkan Bonus Pull persisten.
          </p>
        </div>

        {dbOffline ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p>
              Koneksi ke server sedang sibuk. Silakan muat ulang halaman
              beberapa saat lagi untuk melihat progres misi Anda.
            </p>
            <a
              href="/missions"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-amber-300/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
            >
              Muat Ulang
            </a>
          </div>
        ) : (
          <MissionsView
            dailyMissions={dailyMissions}
            achievements={achievements}
            metrics={metrics}
            dailyRemaining={dailyRemaining}
            bonusPulls={bonusPulls}
            loginCalendar={loginCalendar}
          />
        )}
      </main>
    </>
  );
}

export default function MissionsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-12 w-72 animate-pulse rounded-xl bg-slate-900" />
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="h-24 animate-pulse rounded-2xl bg-slate-900" />
              <div className="h-24 animate-pulse rounded-2xl bg-slate-900" />
              <div className="h-24 animate-pulse rounded-2xl bg-slate-900" />
              <div className="h-24 animate-pulse rounded-2xl bg-slate-900" />
            </div>
            <div className="mt-6 h-64 animate-pulse rounded-2xl bg-slate-900" />
          </div>
        }
      >
        <MissionsContent />
      </Suspense>
    </div>
  );
}
