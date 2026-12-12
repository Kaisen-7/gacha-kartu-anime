import { prisma } from "@/lib/prisma";

export interface FollowedPublicProfileDTO {
  userId: string;
  displayName: string;
  image: string | null;
  profileHref: string;
  uniqueCards: number;
  uniqueUr: number;
  uniqueSsr: number;
  totalCopies: number;
  longestStreak: number;
  followerCount: number;
  followedAtIso: string;
}

interface RawFollowedRow {
  id: string;
  name: string | null;
  image: string | null;
  longestStreak: number;
  followedAt: Date;
  uniqueCards: number;
  uniqueUr: number;
  uniqueSsr: number;
  totalCopies: number;
  followerCount: number;
}

function formatDisplayName(name: string | null, userId: string): string {
  const clean = name?.trim();
  if (clean && clean.length > 0) {
    return clean;
  }
  return `Kolektor #${userId.slice(-4).toUpperCase()}`;
}

/**
 * Returns public profiles followed by viewerId.
 * Strictly enforces u."isProfilePublic" = true and NEVER selects or exposes user email.
 */
export async function queryFollowedPublicProfiles(
  viewerId: string
): Promise<FollowedPublicProfileDTO[]> {
  const cleanViewerId = viewerId.trim();
  if (!cleanViewerId) {
    return [];
  }

  const rows = await prisma.$queryRaw<RawFollowedRow[]>`
    SELECT
      u.id,
      u.name,
      u.image,
      u."longestStreak",
      uf."createdAt" AS "followedAt",
      COUNT(uc.id)::int AS "uniqueCards",
      COUNT(*) FILTER (WHERE c.rarity = 'UR')::int AS "uniqueUr",
      COUNT(*) FILTER (WHERE c.rarity = 'SSR')::int AS "uniqueSsr",
      COALESCE(SUM(uc.quantity), 0)::int AS "totalCopies",
      (
        SELECT COUNT(*)::int
        FROM "UserFollow" uf2
        WHERE uf2."followingId" = u.id
      ) AS "followerCount"
    FROM "UserFollow" uf
    INNER JOIN "User" u ON u.id = uf."followingId"
    LEFT JOIN "UserCard" uc ON uc."userId" = u.id
    LEFT JOIN "Card" c ON c.id = uc."cardId"
    WHERE uf."followerId" = ${cleanViewerId}
      AND u."isProfilePublic" = true
    GROUP BY u.id, u.name, u.image, u."longestStreak", uf."createdAt"
    ORDER BY
      "uniqueCards" DESC,
      "uniqueUr" DESC,
      "uniqueSsr" DESC,
      "totalCopies" DESC,
      uf."createdAt" DESC,
      u.id ASC
  `;

  return rows.map((row) => ({
    userId: row.id,
    displayName: formatDisplayName(row.name, row.id),
    image: row.image,
    profileHref: `/profile/${row.id}`,
    uniqueCards: Number(row.uniqueCards),
    uniqueUr: Number(row.uniqueUr),
    uniqueSsr: Number(row.uniqueSsr),
    totalCopies: Number(row.totalCopies),
    longestStreak: Number(row.longestStreak),
    followerCount: Number(row.followerCount),
    followedAtIso:
      row.followedAt instanceof Date
        ? row.followedAt.toISOString()
        : new Date(row.followedAt).toISOString(),
  }));
}

/**
 * Returns follower count for a target user and whether viewerId currently follows them.
 * Never selects user email or follower identities.
 */
export async function getProfileFollowMeta(
  viewerId: string | null,
  targetUserId: string
): Promise<{ followerCount: number; isFollowing: boolean }> {
  const [followerCount, existingFollow] = await Promise.all([
    prisma.userFollow.count({
      where: { followingId: targetUserId },
    }),
    viewerId && viewerId !== targetUserId
      ? prisma.userFollow.findUnique({
          where: {
            followerId_followingId: {
              followerId: viewerId,
              followingId: targetUserId,
            },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  return {
    followerCount,
    isFollowing: Boolean(existingFollow),
  };
}
