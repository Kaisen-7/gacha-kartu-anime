"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type CreateSharedPullResult =
  | {
      ok: true;
      token: string;
      path: string;
    }
  | {
      ok: false;
      error: string;
    };

export type RevokeSharedPullResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      error: string;
    };

function generateShareToken(): string {
  return randomBytes(18).toString("base64url");
}

/**
 * Server Action (opt-in): membuat tautan publik read-only untuk batch pull nyata milik pengguna.
 * Memverifikasi kepemilikan batch langsung dari tabel PullHistory (anti-spoofing).
 */
export async function createSharedPullLink(
  batchId: string
): Promise<CreateSharedPullResult> {
  const cleanBatchId = typeof batchId === "string" ? batchId.trim() : "";
  if (!cleanBatchId || cleanBatchId.length > 100) {
    return {
      ok: false,
      error: "Batch hasil pull tidak valid.",
    };
  }

  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk membuat tautan bagikan.",
    };
  }

  const userId = session.user.id;

  try {
    const existing = await prisma.sharedPull.findUnique({
      where: {
        userId_batchId: {
          userId,
          batchId: cleanBatchId,
        },
      },
      select: {
        id: true,
        token: true,
        isRevoked: true,
      },
    });

    if (existing && !existing.isRevoked) {
      return {
        ok: true,
        token: existing.token,
        path: `/pull/${existing.token}`,
      };
    }

    const historyRows = await prisma.pullHistory.findMany({
      where: {
        userId,
        batchId: cleanBatchId,
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        bannerId: true,
        cardId: true,
        createdAt: true,
      },
    });

    if (historyRows.length === 0) {
      return {
        ok: false,
        error: "Riwayat batch pull tidak ditemukan atau bukan milik akun Anda.",
      };
    }

    const token = generateShareToken();
    const bannerId = historyRows[0].bannerId;
    const pulledAt = historyRows[0].createdAt;
    const cardIds = historyRows.map((row) => row.cardId);

    if (existing && existing.isRevoked) {
      const updated = await prisma.sharedPull.update({
        where: { id: existing.id },
        data: {
          token,
          isRevoked: false,
          cardIds,
        },
        select: { token: true },
      });

      revalidatePath(`/pull/${existing.token}`);
      revalidatePath(`/pull/${updated.token}`);

      return {
        ok: true,
        token: updated.token,
        path: `/pull/${updated.token}`,
      };
    }

    const created = await prisma.sharedPull.create({
      data: {
        token,
        userId,
        bannerId,
        batchId: cleanBatchId,
        cardIds,
        pulledAt,
      },
      select: { token: true },
    });

    return {
      ok: true,
      token: created.token,
      path: `/pull/${created.token}`,
    };
  } catch (err) {
    console.error("createSharedPullLink error:", err);
    return {
      ok: false,
      error: "Gagal membuat tautan hasil pull. Coba lagi beberapa saat.",
    };
  }
}

/**
 * Server Action (Opsi A): mencabut tautan publik hasil pull milik pengguna sendiri.
 */
export async function revokeSharedPullLink(
  token: string
): Promise<RevokeSharedPullResult> {
  const cleanToken = typeof token === "string" ? token.trim() : "";
  if (!cleanToken || cleanToken.length > 128) {
    return {
      ok: false,
      error: "Token tautan tidak valid.",
    };
  }

  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mencabut tautan.",
    };
  }

  const userId = session.user.id;

  try {
    const shared = await prisma.sharedPull.findUnique({
      where: { token: cleanToken },
      select: {
        id: true,
        userId: true,
        isRevoked: true,
      },
    });

    if (!shared || shared.userId !== userId) {
      return {
        ok: false,
        error: "Tautan hasil pull tidak ditemukan atau bukan milik Anda.",
      };
    }

    if (!shared.isRevoked) {
      await prisma.sharedPull.update({
        where: { id: shared.id },
        data: { isRevoked: true },
      });
    }

    revalidatePath(`/pull/${cleanToken}`);
    return { ok: true };
  } catch (err) {
    console.error("revokeSharedPullLink error:", err);
    return {
      ok: false,
      error: "Gagal mencabut tautan hasil pull. Coba lagi beberapa saat.",
    };
  }
}
