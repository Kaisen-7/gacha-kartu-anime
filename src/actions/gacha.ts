"use server";

import { randomInt, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { Rarity } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import {
  applyDuplicateConversion,
  computeDailyLimitState,
  consumePullBudget,
  evaluateDailyStreakOnPull,
  type DailyLimitSnapshot,
} from "@/lib/daily-limit";
import {
  DUPE_CONVERSION_POINTS,
  simulatePullBatch,
  type RarityValue,
} from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";
import {
  getFeaturedUrIds,
  isEternalLegendsBanner,
} from "@/lib/banner-rotation";
import { buildActiveBannerWhere } from "@/lib/banner-schedule";
import { checkPullRateLimit } from "@/lib/rate-limit";

export interface PulledCardDTO {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  isLimited: boolean;
  isRateUp: boolean;
  isNew: boolean;
  isDuplicate: boolean;
  convertedPoints: number;
}

export interface PullConversionSummary {
  duplicateCount: number;
  gainedPoints: number;
  gainedPulls: number;
}

export interface PullStreakSummary {
  currentStreak: number;
  longestStreak: number;
  bonusPullsAwarded: number;
  incrementedToday: boolean;
}

export type PullGachaResult =
  | {
      ok: true;
      cards: PulledCardDTO[];
      limitState: DailyLimitSnapshot;
      pityCount: number;
      isGuaranteed: boolean;
      sparkPoints: number;
      sparkTargetCardId: string | null;
      conversionSummary: PullConversionSummary;
      streakSummary: PullStreakSummary;
      pullBatchId: string;
      pulledAtIso: string;
    }
  | {
      ok: false;
      error: string;
      code?:
        | "UNAUTHORIZED"
        | "DAILY_LIMIT_EXCEEDED"
        | "RATE_LIMITED"
        | "INVALID_INPUT"
        | "NOT_FOUND";
    };

function cryptoRandomFraction(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

function cryptoRandomIndex(length: number): number {
  if (length <= 1) return 0;
  return randomInt(0, length);
}

/**
 * Server Action: performs 1x or 10x gacha pull atomically inside a single Prisma transaction
 * with row-level locking on User, WIB daily quota + bonus pulls, duplicate conversion, and daily streak.
 */
export async function pullGacha(
  bannerId: string,
  count: 1 | 10
): Promise<PullGachaResult> {
  if (!bannerId || (count !== 1 && count !== 10)) {
    return {
      ok: false,
      error: "Permintaan pull tidak valid.",
      code: "INVALID_INPUT",
    };
  }

  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk melakukan pull.",
      code: "UNAUTHORIZED",
    };
  }

  const userId = session.user.id;
  const now = new Date();

  let clientIp: string | null = null;
  try {
    const reqHeaders = await headers();
    const forwardedFor = reqHeaders.get("x-forwarded-for");
    clientIp =
      forwardedFor?.split(",")[0]?.trim() ||
      reqHeaders.get("x-real-ip")?.trim() ||
      null;
  } catch {
    clientIp = null;
  }

  const rateLimit = await checkPullRateLimit({ userId, ip: clientIp, now });
  if (!rateLimit.allowed) {
    const waitSeconds = rateLimit.retryAfterSeconds ?? 60;
    return {
      ok: false,
      error: `Terlalu banyak permintaan pull dalam waktu singkat. Mohon tunggu ${waitSeconds} detik sebelum mencoba lagi.`,
      code: "RATE_LIMITED",
    };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const banner = await tx.banner.findFirst({
        where: {
          id: bannerId,
          ...buildActiveBannerWhere(now),
        },
        select: {
          id: true,
          cards: {
            select: {
              isRateUp: true,
              card: {
                select: {
                  id: true,
                  name: true,
                  series: true,
                  rarity: true,
                  imageUrl: true,
                  description: true,
                  isLimited: true,
                },
              },
            },
          },
        },
      });

      if (!banner || banner.cards.length === 0) {
        return {
          ok: false as const,
          error: "Banner aktif tidak ditemukan atau belum memiliki kartu.",
          code: "NOT_FOUND" as const,
        };
      }

      const lockedUsers = await tx.$queryRaw<
        Array<{
          id: string;
          dailyPullDate: string | null;
          dailyPullsUsed: number;
          bonusPulls: number;
          dupePoints: number;
          currentStreak: number;
          longestStreak: number;
          lastStreakDate: string | null;
        }>
      >`
        SELECT id, "dailyPullDate", "dailyPullsUsed", "bonusPulls", "dupePoints",
               "currentStreak", "longestStreak", "lastStreakDate"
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

      const limitState = computeDailyLimitState({
        dailyPullDate: lockedUser.dailyPullDate,
        dailyPullsUsed: lockedUser.dailyPullsUsed,
        bonusPulls: lockedUser.bonusPulls,
        dupePoints: lockedUser.dupePoints,
        currentStreak: lockedUser.currentStreak,
        longestStreak: lockedUser.longestStreak,
        lastStreakDate: lockedUser.lastStreakDate,
        now,
      });

      const budget = consumePullBudget(limitState, count);
      if (!budget.ok) {
        return {
          ok: false as const,
          error: `Kuota pull tidak mencukupi. Dibutuhkan ${count} pull, tersisa ${limitState.totalAvailable} pull (${limitState.dailyRemaining} harian + ${limitState.bonusPulls} bonus).`,
          code: "DAILY_LIMIT_EXCEEDED" as const,
        };
      }

      const pityRecord = await tx.pityTracker.findUnique({
        where: {
          userId_bannerId: {
            userId,
            bannerId: banner.id,
          },
        },
      });

      const batch = simulatePullBatch({
        count,
        startPity: pityRecord?.pityCount ?? 0,
        startGuaranteed: pityRecord?.isGuaranteed ?? false,
        randomFn: cryptoRandomFraction,
      });

      const isEternalLegends = isEternalLegendsBanner(banner.id);
      const featuredUrSet = isEternalLegends
        ? new Set(getFeaturedUrIds(now))
        : null;

      const rateUpUrPool = banner.cards.filter(
        (bc) =>
          bc.card.rarity === Rarity.UR &&
          (featuredUrSet ? featuredUrSet.has(bc.card.id) : bc.isRateUp)
      );
      const standardUrPool = banner.cards.filter(
        (bc) =>
          bc.card.rarity === Rarity.UR &&
          (featuredUrSet ? !featuredUrSet.has(bc.card.id) : !bc.isRateUp)
      );
      const allUrPool = banner.cards.filter(
        (bc) => bc.card.rarity === Rarity.UR
      );

      const poolsByRarity: Record<RarityValue, typeof banner.cards> = {
        UR: allUrPool,
        SSR: banner.cards.filter((bc) => bc.card.rarity === Rarity.SSR),
        SR: banner.cards.filter((bc) => bc.card.rarity === Rarity.SR),
        R: banner.cards.filter((bc) => bc.card.rarity === Rarity.R),
      };

      const selectedRolls: Array<{
        card: (typeof banner.cards)[number]["card"];
        rarity: RarityValue;
        isRateUp: boolean;
      }> = [];
      const cardIncrements = new Map<string, number>();

      for (const roll of batch.pulls) {
        let candidatePool = poolsByRarity[roll.rarity];
        if (roll.rarity === "UR") {
          if (roll.isRateUpWin && rateUpUrPool.length > 0) {
            candidatePool = rateUpUrPool;
          } else if (!roll.isRateUpWin && standardUrPool.length > 0) {
            candidatePool = standardUrPool;
          }
        }

        if (candidatePool.length === 0) {
          candidatePool = banner.cards;
        }

        const chosen = candidatePool[cryptoRandomIndex(candidatePool.length)];
        const card = chosen.card;
        selectedRolls.push({
          card,
          rarity: card.rarity as RarityValue,
          isRateUp: featuredUrSet
            ? featuredUrSet.has(card.id)
            : chosen.isRateUp,
        });
        cardIncrements.set(card.id, (cardIncrements.get(card.id) ?? 0) + 1);
      }

      const uniqueCardIds = Array.from(cardIncrements.keys());
      const existingOwned = await tx.userCard.findMany({
        where: {
          userId,
          cardId: { in: uniqueCardIds },
        },
        select: { cardId: true },
      });
      const ownedSet = new Set(existingOwned.map((uc) => uc.cardId));

      const duplicateRarities: RarityValue[] = [];
      const pulledCards: PulledCardDTO[] = [];

      for (const item of selectedRolls) {
        const isDuplicate = ownedSet.has(item.card.id);
        const isNew = !isDuplicate;
        let convertedPoints = 0;

        if (isDuplicate) {
          convertedPoints = DUPE_CONVERSION_POINTS[item.rarity];
          duplicateRarities.push(item.rarity);
        } else {
          ownedSet.add(item.card.id);
        }

        pulledCards.push({
          id: item.card.id,
          name: item.card.name,
          series: item.card.series,
          rarity: item.rarity,
          imageUrl: item.card.imageUrl,
          description: item.card.description,
          isLimited: item.card.isLimited,
          isRateUp: item.isRateUp,
          isNew,
          isDuplicate,
          convertedPoints,
        });
      }

      const conversion = applyDuplicateConversion(
        budget.nextBonusPulls,
        limitState.dupePoints,
        duplicateRarities
      );

      const streakEval = evaluateDailyStreakOnPull({
        currentStreak: lockedUser.currentStreak,
        longestStreak: lockedUser.longestStreak,
        lastStreakDate: lockedUser.lastStreakDate,
        todayWibKey: limitState.todayWibKey,
      });

      const finalBonusPulls =
        conversion.nextBonusPulls + streakEval.streakBonusPulls;

      await tx.user.update({
        where: { id: userId },
        data: {
          dailyPullDate: limitState.todayWibKey,
          dailyPullsUsed: budget.nextDailyUsed,
          bonusPulls: finalBonusPulls,
          dupePoints: conversion.nextDupePoints,
          currentStreak: streakEval.nextStreak,
          longestStreak: streakEval.nextLongestStreak,
          lastStreakDate: streakEval.nextLastStreakDate,
        },
      });

      // Satu query untuk semua kartu (sebelumnya 1 upsert per kartu unik)
      const incrementRows = Array.from(cardIncrements.entries());
      const valuesSql = incrementRows
        .map((_, i) => `($${i * 4 + 1}, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4})`)
        .join(", ");
      await tx.$executeRawUnsafe(
        `INSERT INTO "UserCard" ("id", "userId", "cardId", "quantity")
         VALUES ${valuesSql}
         ON CONFLICT ("userId", "cardId")
         DO UPDATE SET "quantity" = "UserCard"."quantity" + EXCLUDED."quantity"`,
        ...incrementRows.flatMap(([cardId, incrementBy]) => [
          randomUUID(),
          userId,
          cardId,
          incrementBy,
        ])
      );

      const updatedPity = await tx.pityTracker.upsert({
        where: {
          userId_bannerId: {
            userId,
            bannerId: banner.id,
          },
        },
        update: {
          pityCount: batch.endPity,
          isGuaranteed: batch.endGuaranteed,
          sparkPoints: { increment: count },
        },
        create: {
          userId,
          bannerId: banner.id,
          pityCount: batch.endPity,
          isGuaranteed: batch.endGuaranteed,
          sparkPoints: count,
        },
        select: {
          sparkPoints: true,
          sparkTargetCardId: true,
        },
      });

      const pullBatchId = randomUUID();

      await tx.pullHistory.createMany({
        data: pulledCards.map((c) => ({
          userId,
          bannerId: banner.id,
          cardId: c.id,
          rarity: c.rarity as Rarity,
          batchId: pullBatchId,
        })),
      });

      const nextLimitState = computeDailyLimitState({
        dailyPullDate: limitState.todayWibKey,
        dailyPullsUsed: budget.nextDailyUsed,
        bonusPulls: finalBonusPulls,
        dupePoints: conversion.nextDupePoints,
        currentStreak: streakEval.nextStreak,
        longestStreak: streakEval.nextLongestStreak,
        lastStreakDate: streakEval.nextLastStreakDate,
        now,
      });

      return {
        ok: true as const,
        cards: pulledCards,
        limitState: nextLimitState,
        pityCount: batch.endPity,
        isGuaranteed: batch.endGuaranteed,
        sparkPoints: updatedPity.sparkPoints,
        sparkTargetCardId: updatedPity.sparkTargetCardId,
        conversionSummary: {
          duplicateCount: duplicateRarities.length,
          gainedPoints: conversion.gainedPoints,
          gainedPulls: conversion.gainedPulls,
        },
        streakSummary: {
          currentStreak: streakEval.nextStreak,
          longestStreak: streakEval.nextLongestStreak,
          bonusPullsAwarded: streakEval.streakBonusPulls,
          incrementedToday: streakEval.streakIncremented,
        },
        pullBatchId,
        pulledAtIso: now.toISOString(),
      };
    });

    return result;
  } catch (err) {
    console.error("pullGacha error:", err);
    return {
      ok: false,
      error: "Terjadi kesalahan saat memproses pull di server.",
    };
  }
}
