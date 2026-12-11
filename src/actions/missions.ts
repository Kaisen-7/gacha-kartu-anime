"use server";

import { revalidatePath } from "next/cache";
import { Prisma, Rarity } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { getWibDateKey } from "@/lib/daily-limit";
import {
  ACHIEVEMENT_MAP,
  DAILY_MISSION_MAP,
  getWibDayStartUtc,
  type MissionDefinition,
  type MissionMetric,
  type MissionProgressMetrics,
} from "@/lib/missions";
import { prisma } from "@/lib/prisma";

export type ClaimRewardResult =
  | {
      ok: true;
      rewardPulls: number;
      nextBonusPulls: number;
    }
  | {
      ok: false;
      error: string;
      code:
        | "UNAUTHORIZED"
        | "NOT_FOUND"
        | "NOT_ELIGIBLE"
        | "ALREADY_CLAIMED"
        | "ERROR";
    };

async function computeMetricForUser(
  tx: Prisma.TransactionClient,
  userId: string,
  metric: MissionMetric,
  longestStreak: number,
  now: Date
): Promise<number> {
  switch (metric) {
    case "dailyPulls":
      return tx.pullHistory.count({
        where: {
          userId,
          createdAt: { gte: getWibDayStartUtc(now) },
        },
      });
    case "totalPulls":
      return tx.pullHistory.count({ where: { userId } });
    case "uniqueCards":
      return tx.userCard.count({ where: { userId } });
    case "uniqueSsr":
      return tx.userCard.count({
        where: { userId, card: { rarity: Rarity.SSR } },
      });
    case "uniqueUr":
      return tx.userCard.count({
        where: { userId, card: { rarity: Rarity.UR } },
      });
    case "longestStreak":
      return longestStreak;
  }
}

export async function loadUserMissionMetrics(
  userId: string,
  longestStreak: number,
  now: Date = new Date()
): Promise<MissionProgressMetrics> {
  const wibStart = getWibDayStartUtc(now);
  const [dailyPulls, totalPulls, uniqueCards, uniqueSsr, uniqueUr] =
    await Promise.all([
      prisma.pullHistory.count({
        where: { userId, createdAt: { gte: wibStart } },
      }),
      prisma.pullHistory.count({ where: { userId } }),
      prisma.userCard.count({ where: { userId } }),
      prisma.userCard.count({
        where: { userId, card: { rarity: Rarity.SSR } },
      }),
      prisma.userCard.count({
        where: { userId, card: { rarity: Rarity.UR } },
      }),
    ]);

  return {
    dailyPulls,
    totalPulls,
    uniqueCards,
    uniqueSsr,
    uniqueUr,
    longestStreak,
  };
}

async function executeClaimTransaction(options: {
  definition: MissionDefinition;
  alreadyClaimedMessage: string;
  notEligibleLabel: string;
  hasExistingClaim: (
    tx: Prisma.TransactionClient,
    userId: string
  ) => Promise<boolean>;
  insertClaim: (
    tx: Prisma.TransactionClient,
    userId: string
  ) => Promise<void>;
  now: Date;
}): Promise<ClaimRewardResult> {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mengklaim hadiah.",
      code: "UNAUTHORIZED",
    };
  }

  const userId = session.user.id;
  const { definition, alreadyClaimedMessage, notEligibleLabel, now } = options;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const lockedUsers = await tx.$queryRaw<
        Array<{ id: string; bonusPulls: number; longestStreak: number }>
      >`
        SELECT id, "bonusPulls", "longestStreak"
        FROM "User"
        WHERE id = ${userId}
        FOR UPDATE
      `;

      const lockedUser = lockedUsers[0];
      if (!lockedUser) {
        return {
          ok: false as const,
          error: "Akun pengguna tidak ditemukan.",
          code: "UNAUTHORIZED" as const,
        };
      }

      if (await options.hasExistingClaim(tx, userId)) {
        return {
          ok: false as const,
          error: alreadyClaimedMessage,
          code: "ALREADY_CLAIMED" as const,
        };
      }

      const progress = await computeMetricForUser(
        tx,
        userId,
        definition.metric,
        lockedUser.longestStreak,
        now
      );
      if (progress < definition.target) {
        return {
          ok: false as const,
          error: `${notEligibleLabel} (${progress}/${definition.target}).`,
          code: "NOT_ELIGIBLE" as const,
        };
      }

      await options.insertClaim(tx, userId);

      const nextBonusPulls = lockedUser.bonusPulls + definition.rewardPulls;
      await tx.user.update({
        where: { id: userId },
        data: { bonusPulls: nextBonusPulls },
      });

      return {
        ok: true as const,
        rewardPulls: definition.rewardPulls,
        nextBonusPulls,
      };
    });

    if (result.ok) {
      revalidatePath("/missions");
      revalidatePath("/gacha");
      revalidatePath("/");
    }
    return result;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return {
        ok: false,
        error: alreadyClaimedMessage,
        code: "ALREADY_CLAIMED",
      };
    }
    console.error("Mission claim error:", err);
    return {
      ok: false,
      error: "Gagal mengklaim hadiah di server.",
      code: "ERROR",
    };
  }
}

/**
 * Server Action: atomically claims a completed WIB daily mission reward (+Bonus Pulls).
 */
export async function claimDailyMission(
  missionId: string
): Promise<ClaimRewardResult> {
  const mission = DAILY_MISSION_MAP.get(missionId);
  if (!mission) {
    return { ok: false, error: "Misi harian tidak ditemukan.", code: "NOT_FOUND" };
  }

  const now = new Date();
  const wibDateKey = getWibDateKey(now);

  return executeClaimTransaction({
    definition: mission,
    alreadyClaimedMessage: "Hadiah misi harian ini sudah diklaim hari ini.",
    notEligibleLabel: "Progres misi belum terpenuhi",
    now,
    hasExistingClaim: async (tx, userId) =>
      Boolean(
        await tx.userDailyMissionClaim.findUnique({
          where: {
            userId_missionId_wibDateKey: {
              userId,
              missionId: mission.id,
              wibDateKey,
            },
          },
          select: { id: true },
        })
      ),
    insertClaim: async (tx, userId) => {
      await tx.userDailyMissionClaim.create({
        data: {
          userId,
          missionId: mission.id,
          wibDateKey,
          rewardPulls: mission.rewardPulls,
        },
      });
    },
  });
}

/**
 * Server Action: atomically claims a one-time lifetime achievement reward (+Bonus Pulls).
 */
export async function claimAchievement(
  achievementId: string
): Promise<ClaimRewardResult> {
  const achievement = ACHIEVEMENT_MAP.get(achievementId);
  if (!achievement) {
    return {
      ok: false,
      error: "Achievement tidak ditemukan.",
      code: "NOT_FOUND",
    };
  }

  const now = new Date();

  return executeClaimTransaction({
    definition: achievement,
    alreadyClaimedMessage: "Achievement ini sudah pernah diklaim.",
    notEligibleLabel: "Syarat achievement belum terpenuhi",
    now,
    hasExistingClaim: async (tx, userId) =>
      Boolean(
        await tx.userAchievementClaim.findUnique({
          where: {
            userId_achievementId: {
              userId,
              achievementId: achievement.id,
            },
          },
          select: { id: true },
        })
      ),
    insertClaim: async (tx, userId) => {
      await tx.userAchievementClaim.create({
        data: {
          userId,
          achievementId: achievement.id,
          rewardPulls: achievement.rewardPulls,
        },
      });
    },
  });
}
