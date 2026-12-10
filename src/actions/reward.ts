"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DAILY_COOLDOWN_MS, DAILY_REWARD_COINS } from "@/lib/gacha-rates";

export type ClaimDailyResult =
  | {
      ok: true;
      addedCoins: number;
      coins: number;
      lastDailyAt: string;
    }
  | {
      ok: false;
      error: string;
      nextClaimAt?: string;
    };

function formatRemainingTime(msRemaining: number): string {
  const totalMinutes = Math.max(1, Math.ceil(msRemaining / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return `${hours} jam ${minutes} menit`;
  }
  if (hours > 0) {
    return `${hours} jam`;
  }
  return `${minutes} menit`;
}

/**
 * Server Action: grants 160 daily login coins once every 24 hours inside a single Prisma transaction.
 */
export async function claimDaily(): Promise<ClaimDailyResult> {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mengklaim koin harian.",
    };
  }

  const userId = session.user.id;
  const now = new Date();
  const cutoff = new Date(now.getTime() - DAILY_COOLDOWN_MS);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: userId,
          OR: [{ lastDailyAt: null }, { lastDailyAt: { lte: cutoff } }],
        },
        data: {
          coins: { increment: DAILY_REWARD_COINS },
          lastDailyAt: now,
        },
      });

      if (updated.count === 0) {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { lastDailyAt: true },
        });
        if (!user) {
          return {
            ok: false as const,
            error: "Akun pengguna tidak ditemukan.",
          };
        }
        const nextClaimMs =
          (user.lastDailyAt?.getTime() ?? now.getTime()) + DAILY_COOLDOWN_MS;
        const remainingMs = Math.max(0, nextClaimMs - now.getTime());
        return {
          ok: false as const,
          error: `Koin harian sudah diklaim. Bisa klaim lagi dalam ${formatRemainingTime(remainingMs)}.`,
          nextClaimAt: new Date(nextClaimMs).toISOString(),
        };
      }

      const freshUser = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { coins: true, lastDailyAt: true },
      });

      return {
        ok: true as const,
        addedCoins: DAILY_REWARD_COINS,
        coins: freshUser.coins,
        lastDailyAt: (freshUser.lastDailyAt ?? now).toISOString(),
      };
    });

    if (result.ok) {
      revalidatePath("/gacha");
      revalidatePath("/");
    }

    return result;
  } catch (err) {
    console.error("claimDaily error:", err);
    return {
      ok: false,
      error: "Terjadi kesalahan saat mengklaim koin harian.",
    };
  }
}
