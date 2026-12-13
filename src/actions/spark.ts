"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Rarity } from "@prisma/client";
import type { PullConversionSummary, PulledCardDTO } from "@/actions/gacha";
import { getServerSession } from "@/lib/auth";
import {
  getFeaturedUrIds,
  isEternalLegendsBanner,
} from "@/lib/banner-rotation";
import { buildActiveBannerWhere } from "@/lib/banner-schedule";
import {
  applyDuplicateConversion,
  computeDailyLimitState,
  type DailyLimitSnapshot,
} from "@/lib/daily-limit";
import {
  DUPE_CONVERSION_POINTS,
  SPARK_THRESHOLD,
  type RarityValue,
} from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";

export type SetBannerSparkTargetResult =
  | {
      ok: true;
      bannerId: string;
      sparkTargetCardId: string;
      sparkPoints: number;
      pityCount: number;
      isGuaranteed: boolean;
      targetCardName: string;
    }
  | {
      ok: false;
      error: string;
      code?: "UNAUTHORIZED" | "INVALID_INPUT" | "NOT_FOUND" | "INVALID_TARGET";
    };

export type RedeemBannerSparkResult =
  | {
      ok: true;
      bannerId: string;
      card: PulledCardDTO;
      conversionSummary: PullConversionSummary;
      limitState: DailyLimitSnapshot;
      pityCount: number;
      isGuaranteed: boolean;
      sparkPoints: number;
      sparkTargetCardId: string;
      pullBatchId: string;
      pulledAtIso: string;
    }
  | {
      ok: false;
      error: string;
      code?:
        | "UNAUTHORIZED"
        | "INVALID_INPUT"
        | "NOT_FOUND"
        | "NO_TARGET"
        | "INVALID_TARGET"
        | "INSUFFICIENT_SPARK";
    };

/**
 * Server Action: sets or switches the UR Spark target for an active banner.
 * Switching target NEVER resets accumulated sparkPoints, pityCount, or 50/50 guarantee.
 */
export async function setBannerSparkTarget(
  bannerId: string,
  cardId: string
): Promise<SetBannerSparkTargetResult> {
  if (!bannerId || !cardId) {
    return {
      ok: false,
      error: "Permintaan target Spark tidak valid.",
      code: "INVALID_INPUT",
    };
  }

  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk memilih target Spark.",
      code: "UNAUTHORIZED",
    };
  }

  const userId = session.user.id;
  const now = new Date();

  try {
    const banner = await prisma.banner.findFirst({
      where: {
        id: bannerId,
        ...buildActiveBannerWhere(now),
      },
      select: { id: true },
    });

    if (!banner) {
      return {
        ok: false,
        error: "Banner aktif tidak ditemukan.",
        code: "NOT_FOUND",
      };
    }

    const targetBannerCard = await prisma.bannerCard.findFirst({
      where: {
        bannerId: banner.id,
        cardId,
        card: {
          rarity: Rarity.UR,
        },
      },
      include: {
        card: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!targetBannerCard) {
      return {
        ok: false,
        error: "Kartu target harus berupa kartu UR yang tersedia pada banner ini.",
        code: "INVALID_TARGET",
      };
    }

    const updated = await prisma.pityTracker.upsert({
      where: {
        userId_bannerId: {
          userId,
          bannerId: banner.id,
        },
      },
      update: {
        sparkTargetCardId: targetBannerCard.card.id,
      },
      create: {
        userId,
        bannerId: banner.id,
        pityCount: 0,
        isGuaranteed: false,
        sparkTargetCardId: targetBannerCard.card.id,
        sparkPoints: 0,
      },
      select: {
        pityCount: true,
        isGuaranteed: true,
        sparkTargetCardId: true,
        sparkPoints: true,
      },
    });

    revalidatePath("/gacha");

    return {
      ok: true,
      bannerId: banner.id,
      sparkTargetCardId: updated.sparkTargetCardId ?? targetBannerCard.card.id,
      sparkPoints: updated.sparkPoints,
      pityCount: updated.pityCount,
      isGuaranteed: updated.isGuaranteed,
      targetCardName: targetBannerCard.card.name,
    };
  } catch (err) {
    console.error("setBannerSparkTarget error:", err);
    return {
      ok: false,
      error: "Terjadi kesalahan saat menyimpan target Spark.",
    };
  }
}

/**
 * Server Action: atomically redeems SPARK_THRESHOLD (300) sparkPoints for the chosen UR target.
 * Uses FOR UPDATE row locks on User and PityTracker to prevent double-redeem races.
 * Independent of pity 120/150 and 50/50 (pityCount and isGuaranteed are NOT reset).
 */
export async function redeemBannerSpark(
  bannerId: string
): Promise<RedeemBannerSparkResult> {
  if (!bannerId) {
    return {
      ok: false,
      error: "Permintaan klaim Spark tidak valid.",
      code: "INVALID_INPUT",
    };
  }

  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mengklaim Spark.",
      code: "UNAUTHORIZED",
    };
  }

  const userId = session.user.id;
  const now = new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const banner = await tx.banner.findFirst({
        where: {
          id: bannerId,
          ...buildActiveBannerWhere(now),
        },
        select: { id: true },
      });

      if (!banner) {
        return {
          ok: false as const,
          error: "Banner aktif tidak ditemukan.",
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

      const lockedPities = await tx.$queryRaw<
        Array<{
          id: string;
          pityCount: number;
          isGuaranteed: boolean;
          sparkTargetCardId: string | null;
          sparkPoints: number;
        }>
      >`
        SELECT id, "pityCount", "isGuaranteed", "sparkTargetCardId", "sparkPoints"
        FROM "PityTracker"
        WHERE "userId" = ${userId} AND "bannerId" = ${banner.id}
        FOR UPDATE
      `;

      const lockedPity = lockedPities[0];
      if (!lockedPity || !lockedPity.sparkTargetCardId) {
        return {
          ok: false as const,
          error: "Pilih kartu target UR terlebih dahulu sebelum mengklaim Spark.",
          code: "NO_TARGET" as const,
        };
      }

      if (lockedPity.sparkPoints < SPARK_THRESHOLD) {
        return {
          ok: false as const,
          error: `Poin Spark belum mencukupi (${lockedPity.sparkPoints}/${SPARK_THRESHOLD}).`,
          code: "INSUFFICIENT_SPARK" as const,
        };
      }

      const targetBannerCard = await tx.bannerCard.findUnique({
        where: {
          bannerId_cardId: {
            bannerId: banner.id,
            cardId: lockedPity.sparkTargetCardId,
          },
        },
        include: {
          card: true,
        },
      });

      if (!targetBannerCard || targetBannerCard.card.rarity !== Rarity.UR) {
        return {
          ok: false as const,
          error: "Kartu target UR tidak valid untuk banner ini. Silakan pilih target ulang.",
          code: "INVALID_TARGET" as const,
        };
      }

      const targetCard = targetBannerCard.card;
      const nextSparkPoints = lockedPity.sparkPoints - SPARK_THRESHOLD;

      await tx.pityTracker.update({
        where: { id: lockedPity.id },
        data: {
          sparkPoints: nextSparkPoints,
        },
      });

      const existingOwned = await tx.userCard.findUnique({
        where: {
          userId_cardId: {
            userId,
            cardId: targetCard.id,
          },
        },
        select: { id: true },
      });

      const isDuplicate = Boolean(existingOwned);
      const isNew = !isDuplicate;

      await tx.userCard.upsert({
        where: {
          userId_cardId: {
            userId,
            cardId: targetCard.id,
          },
        },
        update: {
          quantity: { increment: 1 },
        },
        create: {
          userId,
          cardId: targetCard.id,
          quantity: 1,
        },
      });

      let nextBonusPulls = lockedUser.bonusPulls;
      let nextDupePoints = lockedUser.dupePoints;
      let convertedPoints = 0;
      let gainedPoints = 0;
      let gainedPulls = 0;

      if (isDuplicate) {
        const conversion = applyDuplicateConversion(
          lockedUser.bonusPulls,
          lockedUser.dupePoints,
          ["UR"]
        );
        nextBonusPulls = conversion.nextBonusPulls;
        nextDupePoints = conversion.nextDupePoints;
        convertedPoints = DUPE_CONVERSION_POINTS.UR;
        gainedPoints = conversion.gainedPoints;
        gainedPulls = conversion.gainedPulls;

        await tx.user.update({
          where: { id: userId },
          data: {
            bonusPulls: nextBonusPulls,
            dupePoints: nextDupePoints,
          },
        });
      }

      const pullBatchId = `spark-${randomUUID()}`;

      await tx.pullHistory.create({
        data: {
          userId,
          bannerId: banner.id,
          cardId: targetCard.id,
          rarity: targetCard.rarity,
          batchId: pullBatchId,
        },
      });

      const nextLimitState = computeDailyLimitState({
        dailyPullDate: lockedUser.dailyPullDate,
        dailyPullsUsed: lockedUser.dailyPullsUsed,
        bonusPulls: nextBonusPulls,
        dupePoints: nextDupePoints,
        currentStreak: lockedUser.currentStreak,
        longestStreak: lockedUser.longestStreak,
        lastStreakDate: lockedUser.lastStreakDate,
        now,
      });

      const isRateUp = isEternalLegendsBanner(banner.id)
        ? getFeaturedUrIds(now).includes(targetCard.id)
        : targetBannerCard.isRateUp;

      const cardDto: PulledCardDTO = {
        id: targetCard.id,
        name: targetCard.name,
        series: targetCard.series,
        rarity: targetCard.rarity as RarityValue,
        imageUrl: targetCard.imageUrl,
        description: targetCard.description,
        isLimited: targetCard.isLimited,
        isRateUp,
        isNew,
        isDuplicate,
        convertedPoints,
      };

      return {
        ok: true as const,
        bannerId: banner.id,
        card: cardDto,
        conversionSummary: {
          duplicateCount: isDuplicate ? 1 : 0,
          gainedPoints,
          gainedPulls,
        },
        limitState: nextLimitState,
        pityCount: lockedPity.pityCount,
        isGuaranteed: lockedPity.isGuaranteed,
        sparkPoints: nextSparkPoints,
        sparkTargetCardId: lockedPity.sparkTargetCardId,
        pullBatchId,
        pulledAtIso: now.toISOString(),
      };
    });

    if (result.ok) {
      revalidatePath("/gacha");
      revalidatePath("/inventory");
      revalidatePath("/history");
      revalidatePath("/");
    }

    return result;
  } catch (err) {
    console.error("redeemBannerSpark error:", err);
    return {
      ok: false,
      error: "Terjadi kesalahan saat mengklaim Spark di server.",
    };
  }
}
