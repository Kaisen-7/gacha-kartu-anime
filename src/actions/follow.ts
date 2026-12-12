"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import {
  queryFollowedPublicProfiles,
  type FollowedPublicProfileDTO,
} from "@/lib/follow";
import { prisma } from "@/lib/prisma";

export type ToggleFollowResult =
  | {
      ok: true;
      isFollowing: boolean;
      followerCount: number;
    }
  | {
      ok: false;
      error: string;
      code:
        | "UNAUTHORIZED"
        | "INVALID_INPUT"
        | "SELF_FOLLOW"
        | "NOT_FOUND"
        | "PRIVATE_PROFILE"
        | "ERROR";
    };

/**
 * Server Action: follows or unfollows a collector with strict privacy guards.
 * - Self-follow is always rejected.
 * - Creating a follow requires target.isProfilePublic === true.
 * - Unfollowing is always allowed even if the target switched their profile to private.
 * - Never selects or returns user email.
 */
export async function toggleFollowUser(
  targetUserId: string
): Promise<ToggleFollowResult> {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return {
      ok: false,
      error: "Silakan masuk terlebih dahulu untuk mengikuti kolektor.",
      code: "UNAUTHORIZED",
    };
  }

  const viewerId = session.user.id;
  const cleanTargetId =
    typeof targetUserId === "string" ? targetUserId.trim() : "";

  if (!cleanTargetId) {
    return {
      ok: false,
      error: "ID kolektor tujuan tidak valid.",
      code: "INVALID_INPUT",
    };
  }

  if (cleanTargetId === viewerId) {
    return {
      ok: false,
      error: "Anda tidak dapat mengikuti profil Anda sendiri.",
      code: "SELF_FOLLOW",
    };
  }

  try {
    const existing = await prisma.userFollow.findUnique({
      where: {
        followerId_followingId: {
          followerId: viewerId,
          followingId: cleanTargetId,
        },
      },
      select: { id: true },
    });

    // Unfollow is always permitted even if target recently turned profile private.
    if (existing) {
      await prisma.userFollow.deleteMany({
        where: {
          followerId: viewerId,
          followingId: cleanTargetId,
        },
      });

      const targetMeta = await prisma.user.findUnique({
        where: { id: cleanTargetId },
        select: { isProfilePublic: true },
      });

      const followerCount = targetMeta?.isProfilePublic
        ? await prisma.userFollow.count({
            where: { followingId: cleanTargetId },
          })
        : 0;

      revalidatePath(`/profile/${cleanTargetId}`);
      revalidatePath("/leaderboard");

      return {
        ok: true,
        isFollowing: false,
        followerCount,
      };
    }

    // Creating a new follow: target must exist and have isProfilePublic === true.
    const targetUser = await prisma.user.findUnique({
      where: { id: cleanTargetId },
      select: {
        id: true,
        isProfilePublic: true,
      },
    });

    if (!targetUser) {
      return {
        ok: false,
        error: "Akun kolektor tidak ditemukan.",
        code: "NOT_FOUND",
      };
    }

    if (!targetUser.isProfilePublic) {
      return {
        ok: false,
        error: "Profil kolektor ini bersifat privat dan tidak dapat diikuti.",
        code: "PRIVATE_PROFILE",
      };
    }

    try {
      await prisma.userFollow.create({
        data: {
          followerId: viewerId,
          followingId: cleanTargetId,
        },
      });
    } catch (err) {
      // Idempotent handling if concurrent click triggered unique constraint P2002
      if (
        !(
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002"
        )
      ) {
        throw err;
      }
    }

    const followerCount = await prisma.userFollow.count({
      where: { followingId: cleanTargetId },
    });

    revalidatePath(`/profile/${cleanTargetId}`);
    revalidatePath("/leaderboard");

    return {
      ok: true,
      isFollowing: true,
      followerCount,
    };
  } catch (err) {
    console.error("toggleFollowUser error:", err);
    return {
      ok: false,
      error: "Gagal memperbarui status mengikuti. Silakan coba lagi.",
      code: "ERROR",
    };
  }
}

/**
 * Authenticated helper for fetching followed public profiles of the current viewer.
 * Always filters isProfilePublic = true and never exposes email.
 */
export async function getFollowedPublicProfiles(
  viewerId?: string
): Promise<FollowedPublicProfileDTO[]> {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return [];
  }

  // Prevent IDOR: only allow querying the authenticated viewer's own followed list.
  if (viewerId && viewerId !== session.user.id) {
    return [];
  }

  return queryFollowedPublicProfiles(session.user.id);
}
