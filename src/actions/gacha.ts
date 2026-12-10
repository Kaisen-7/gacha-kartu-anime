"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Rarity } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  COST_PER_PULL,
  simulatePullBatch,
  type RarityValue,
} from "@/lib/gacha-rates";

export interface PulledCardDTO {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  isLimited: boolean;
  isRateUp: boolean;
}

export type PullGachaResult =
  | {
      ok: true;
      cards: PulledCardDTO[];
      remainingCoins: number;
      pityCount: number;
      isGuaranteed: boolean;
    }
  | {
      ok: false;
      error: string;
      code?: "UNAUTHORIZED" | "INSUFFICIENT_COINS" | "INVALID_INPUT" | "NOT_FOUND";
    };

function cryptoRandomFraction(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

function cryptoRandomIndex(length: number): number {
  if (length <= 1) return 0;
  return randomInt(0, length);
}

/**
 * Server Action: performs 1x or 10x gacha pull atomically inside a single Prisma transaction.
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

  try {
    const result = await prisma.$transaction(async (tx) => {
      const banner = await tx.banner.findFirst({
        where: { id: bannerId, isActive: true },
        include: {
          cards: {
            include: { card: true },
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

      const unitCost = banner.costPerPull || COST_PER_PULL;
      const totalCost = unitCost * count;

      const debitResult = await tx.user.updateMany({
        where: {
          id: userId,
          coins: { gte: totalCost },
        },
        data: {
          coins: { decrement: totalCost },
        },
      });

      if (debitResult.count === 0) {
        const existingUser = await tx.user.findUnique({
          where: { id: userId },
          select: { coins: true },
        });
        if (!existingUser) {
          return {
            ok: false as const,
            error: "Akun pengguna tidak ditemukan.",
            code: "UNAUTHORIZED" as const,
          };
        }
        return {
          ok: false as const,
          error: `Koin tidak mencukupi. Dibutuhkan ${totalCost} koin, saldo Anda ${existingUser.coins} koin.`,
          code: "INSUFFICIENT_COINS" as const,
        };
      }

      const updatedUser = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { coins: true },
      });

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

      const rateUpUrPool = banner.cards.filter(
        (bc) => bc.card.rarity === Rarity.UR && bc.isRateUp
      );
      const standardUrPool = banner.cards.filter(
        (bc) => bc.card.rarity === Rarity.UR && !bc.isRateUp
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

      const pulledCards: PulledCardDTO[] = [];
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

        const chosen =
          candidatePool[cryptoRandomIndex(candidatePool.length)];
        const card = chosen.card;

        pulledCards.push({
          id: card.id,
          name: card.name,
          series: card.series,
          rarity: card.rarity as RarityValue,
          imageUrl: card.imageUrl,
          description: card.description,
          isLimited: card.isLimited,
          isRateUp: chosen.isRateUp,
        });

        cardIncrements.set(card.id, (cardIncrements.get(card.id) ?? 0) + 1);
      }

      for (const [cardId, incrementBy] of cardIncrements.entries()) {
        await tx.userCard.upsert({
          where: {
            userId_cardId: {
              userId,
              cardId,
            },
          },
          update: {
            quantity: { increment: incrementBy },
          },
          create: {
            userId,
            cardId,
            quantity: incrementBy,
          },
        });
      }

      await tx.pityTracker.upsert({
        where: {
          userId_bannerId: {
            userId,
            bannerId: banner.id,
          },
        },
        update: {
          pityCount: batch.endPity,
          isGuaranteed: batch.endGuaranteed,
        },
        create: {
          userId,
          bannerId: banner.id,
          pityCount: batch.endPity,
          isGuaranteed: batch.endGuaranteed,
        },
      });

      await tx.pullHistory.createMany({
        data: pulledCards.map((c) => ({
          userId,
          bannerId: banner.id,
          cardId: c.id,
          rarity: c.rarity as Rarity,
        })),
      });

      return {
        ok: true as const,
        cards: pulledCards,
        remainingCoins: updatedUser.coins,
        pityCount: batch.endPity,
        isGuaranteed: batch.endGuaranteed,
      };
    });

    if (result.ok) {
      revalidatePath("/gacha");
      revalidatePath("/inventory");
    }

    return result;
  } catch (err) {
    console.error("pullGacha error:", err);
    return {
      ok: false,
      error: "Terjadi kesalahan saat memproses pull di server.",
    };
  }
}
