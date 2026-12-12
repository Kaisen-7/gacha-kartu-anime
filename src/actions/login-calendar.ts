"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { getWibDateKey } from "@/lib/daily-limit";
import { evaluateLoginCalendarState } from "@/lib/login-calendar";
import { prisma } from "@/lib/prisma";

export type ClaimDailyLoginResult =
  | {
      ok: true;
      cycleNumber: number;
      dayIndex: number;
      wibDateKey: string;
      rewardPulls: number;
      nextBonusPulls: number;
    }
  | {
      ok: false;
      error: string;
      code: "UNAUTHORIZED" | "ALREADY_CLAIMED" | "ERROR";
    };

/**
 * Server Action: atomically claims today's cumulative 7-day WIB login calendar reward (+Bonus Pulls).
 * Uses `SELECT ... FOR UPDATE` on User + unique constraints `(userId, wibDateKey)` & `(userId, cycleNumber, dayIndex)` + P2002 guard.
 */
export async function claimDailyLoginReward(): Promise<ClaimDailyLoginResult> {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mengklaim hadiah login harian.",
      code: "UNAUTHORIZED",
    };
  }

  const userId = session.user.id;
  const now = new Date();
  const todayWibKey = getWibDateKey(now);
  const alreadyClaimedMessage =
    "Hadiah login kalender hari ini (WIB) sudah diklaim. Kembali lagi besok pukul 00:00 WIB!";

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

      const existingToday = await tx.userLoginCalendarClaim.findUnique({
        where: {
          userId_wibDateKey: {
            userId,
            wibDateKey: todayWibKey,
          },
        },
        select: { id: true },
      });

      if (existingToday) {
        return {
          ok: false as const,
          error: alreadyClaimedMessage,
          code: "ALREADY_CLAIMED" as const,
        };
      }

      const existingClaims = await tx.userLoginCalendarClaim.findMany({
        where: { userId },
        select: {
          cycleNumber: true,
          dayIndex: true,
          wibDateKey: true,
          rewardPulls: true,
        },
      });

      const evaluated = evaluateLoginCalendarState(existingClaims, todayWibKey);

      if (
        !evaluated.canClaimToday ||
        evaluated.nextClaimDayIndex === null ||
        evaluated.nextClaimRewardPulls <= 0
      ) {
        return {
          ok: false as const,
          error: alreadyClaimedMessage,
          code: "ALREADY_CLAIMED" as const,
        };
      }

      const cycleNumber = evaluated.cycleNumber;
      const dayIndex = evaluated.nextClaimDayIndex;
      const rewardPulls = evaluated.nextClaimRewardPulls;

      await tx.userLoginCalendarClaim.create({
        data: {
          userId,
          cycleNumber,
          dayIndex,
          wibDateKey: todayWibKey,
          rewardPulls,
        },
      });

      const nextBonusPulls = lockedUser.bonusPulls + rewardPulls;
      await tx.user.update({
        where: { id: userId },
        data: { bonusPulls: nextBonusPulls },
      });

      return {
        ok: true as const,
        cycleNumber,
        dayIndex,
        wibDateKey: todayWibKey,
        rewardPulls,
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
    console.error("Login calendar claim error:", err);
    return {
      ok: false,
      error: "Gagal mengklaim hadiah kalender login di server.",
      code: "ERROR",
    };
  }
}
