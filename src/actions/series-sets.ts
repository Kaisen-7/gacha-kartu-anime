"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { buildActiveBannerWhere } from "@/lib/banner-schedule";
import type { RarityValue } from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";
import { evaluateSeriesSets } from "@/lib/series-sets";

export type ClaimSeriesSetResult =
  | {
      ok: true;
      seriesName: string;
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

/**
 * Server Action: atomically claims a one-time Series Set completion reward (+Bonus Pulls).
 * Uses `SELECT ... FOR UPDATE` on User + unique constraint `(userId, seriesName)` + P2002 guard.
 */
export async function claimSeriesSetReward(
  rawSeriesName: string
): Promise<ClaimSeriesSetResult> {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mengklaim hadiah set seri.",
      code: "UNAUTHORIZED",
    };
  }

  const seriesName = typeof rawSeriesName === "string" ? rawSeriesName.trim() : "";
  if (!seriesName || seriesName.length > 200) {
    return {
      ok: false,
      error: "Nama seri tidak valid.",
      code: "NOT_FOUND",
    };
  }

  const userId = session.user.id;
  const now = new Date();
  const alreadyClaimedMessage = `Hadiah penyelesaian set "${seriesName}" sudah pernah diklaim.`;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const lockedUsers = await tx.$queryRaw<
        Array<{ id: string; bonusPulls: number }>
      >`
        SELECT id, "bonusPulls"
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

      const existingClaim = await tx.userSeriesSetClaim.findUnique({
        where: {
          userId_seriesName: {
            userId,
            seriesName,
          },
        },
        select: { id: true },
      });

      if (existingClaim) {
        return {
          ok: false as const,
          error: alreadyClaimedMessage,
          code: "ALREADY_CLAIMED" as const,
        };
      }

      const seriesCards = await tx.card.findMany({
        where: { series: seriesName },
        select: {
          id: true,
          series: true,
          rarity: true,
          isLimited: true,
        },
      });

      if (seriesCards.length === 0) {
        return {
          ok: false as const,
          error: "Seri tidak ditemukan dalam katalog.",
          code: "NOT_FOUND" as const,
        };
      }

      const seriesCardIds = seriesCards.map((c) => c.id);

      const [ownedCards, activeBannerCards] = await Promise.all([
        tx.userCard.findMany({
          where: {
            userId,
            cardId: { in: seriesCardIds },
          },
          select: { cardId: true },
        }),
        tx.bannerCard.findMany({
          where: {
            cardId: { in: seriesCardIds },
            banner: buildActiveBannerWhere(now),
          },
          select: { cardId: true },
        }),
      ]);

      const evaluated = evaluateSeriesSets(
        seriesCards.map((c) => ({
          id: c.id,
          series: c.series,
          rarity: c.rarity as RarityValue,
          isLimited: c.isLimited,
        })),
        ownedCards.map((o) => o.cardId),
        [],
        activeBannerCards.map((b) => b.cardId)
      );

      const targetSet = evaluated[0];
      if (!targetSet) {
        return {
          ok: false as const,
          error: "Seri tidak dapat dievaluasi.",
          code: "NOT_FOUND" as const,
        };
      }

      if (targetSet.isUnavailable) {
        return {
          ok: false as const,
          error: `Set "${seriesName}" belum tersedia untuk diklaim karena seluruh kartunya merupakan edisi terbatas yang sedang tidak aktif.`,
          code: "NOT_ELIGIBLE" as const,
        };
      }

      if (targetSet.status !== "claimable") {
        return {
          ok: false as const,
          error: `Koleksi set "${seriesName}" belum lengkap (${targetSet.ownedRequiredCount}/${targetSet.requiredTotalCount}).`,
          code: "NOT_ELIGIBLE" as const,
        };
      }

      await tx.userSeriesSetClaim.create({
        data: {
          userId,
          seriesName,
          rewardPulls: targetSet.rewardPulls,
        },
      });

      const nextBonusPulls = lockedUser.bonusPulls + targetSet.rewardPulls;
      await tx.user.update({
        where: { id: userId },
        data: { bonusPulls: nextBonusPulls },
      });

      return {
        ok: true as const,
        seriesName,
        rewardPulls: targetSet.rewardPulls,
        nextBonusPulls,
      };
    });

    if (result.ok) {
      revalidatePath("/missions");
      revalidatePath("/inventory");
      revalidatePath("/gacha");
      revalidatePath("/");
      revalidatePath(`/profile/${userId}`);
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
    console.error("Series set claim error:", err);
    return {
      ok: false,
      error: "Gagal mengklaim hadiah set seri di server.",
      code: "ERROR",
    };
  }
}
