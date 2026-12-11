"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MAX_SHOWCASE_CARDS = 6;
const MAX_PROFILE_BIO_LENGTH = 160;

export interface ProfileShowcaseSettings {
  userId: string;
  isProfilePublic: boolean;
  showcaseCardIds: string[];
  profileBio: string | null;
}

export type UpdateProfileShowcaseResult =
  | {
      ok: true;
      settings: ProfileShowcaseSettings;
    }
  | {
      ok: false;
      error: string;
      code: "UNAUTHORIZED" | "INVALID_INPUT" | "ERROR";
    };

/**
 * Server Action: updates public showcase visibility, bio (max 160 chars), and pinned card IDs (max 6, owned only).
 */
export async function updateProfileShowcase(input: {
  isProfilePublic: boolean;
  showcaseCardIds: string[];
  profileBio?: string | null;
}): Promise<UpdateProfileShowcaseResult> {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mengubah pengaturan profil.",
      code: "UNAUTHORIZED",
    };
  }

  const userId = session.user.id;
  const isProfilePublic = Boolean(input.isProfilePublic);

  const rawBio = typeof input.profileBio === "string" ? input.profileBio : "";
  const trimmedBio = rawBio.replace(/\s+/g, " ").trim();
  const profileBio =
    trimmedBio.length > 0
      ? trimmedBio.slice(0, MAX_PROFILE_BIO_LENGTH)
      : null;

  const dedupedIds: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(input.showcaseCardIds)) {
    for (const rawId of input.showcaseCardIds) {
      if (typeof rawId !== "string") continue;
      const cleanId = rawId.trim();
      if (!cleanId || seen.has(cleanId)) continue;
      seen.add(cleanId);
      dedupedIds.push(cleanId);
      if (dedupedIds.length >= MAX_SHOWCASE_CARDS) break;
    }
  }

  try {
    if (dedupedIds.length > 0) {
      const ownedRows = await prisma.userCard.findMany({
        where: {
          userId,
          cardId: { in: dedupedIds },
        },
        select: { cardId: true },
      });

      if (ownedRows.length !== dedupedIds.length) {
        return {
          ok: false,
          error:
            "Sebagian kartu showcase tidak ditemukan di inventaris Anda.",
          code: "INVALID_INPUT",
        };
      }
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        isProfilePublic,
        showcaseCardIds: dedupedIds,
        profileBio,
      },
    });

    revalidatePath("/inventory");
    revalidatePath("/leaderboard");
    revalidatePath(`/profile/${userId}`);

    return {
      ok: true,
      settings: {
        userId,
        isProfilePublic,
        showcaseCardIds: dedupedIds,
        profileBio,
      },
    };
  } catch (err) {
    console.error("updateProfileShowcase error:", err);
    return {
      ok: false,
      error: "Gagal menyimpan pengaturan profil publik.",
      code: "ERROR",
    };
  }
}
