import { prisma } from "@/lib/prisma";

export interface LeaderboardEntryDTO {
  rank: number;
  userId: string;
  displayName: string;
  isProfilePublic: boolean;
  profileHref: string | null;
  isViewer: boolean;
  uniqueCards: number;
  uniqueUr: number;
  uniqueSsr: number;
  totalCopies: number;
  longestStreak: number;
}

export interface CollectionLeaderboardResult {
  entries: LeaderboardEntryDTO[];
  viewerEntry: LeaderboardEntryDTO | null;
  totalRankedPlayers: number;
}

interface RawLeaderboardRow {
  id: string;
  name: string | null;
  isProfilePublic: boolean;
  longestStreak: number;
  uniqueCards: number;
  uniqueUr: number;
  uniqueSsr: number;
  totalCopies: number;
}

function formatDisplayName(name: string | null, userId: string): string {
  const clean = name?.trim();
  if (clean && clean.length > 0) {
    return clean;
  }
  return `Kolektor #${userId.slice(-4).toUpperCase()}`;
}

/**
 * Computes the server-side collection leaderboard ranked by unique cards,
 * then unique UR, unique SSR, and total copies. Never exposes user email addresses.
 */
export async function getCollectionLeaderboard(options?: {
  viewerUserId?: string | null;
  limit?: number;
}): Promise<CollectionLeaderboardResult> {
  const viewerUserId = options?.viewerUserId ?? null;
  const limit = Math.max(1, Math.min(100, options?.limit ?? 50));

  const rows = await prisma.$queryRaw<RawLeaderboardRow[]>`
    SELECT
      u.id,
      u.name,
      u."isProfilePublic",
      u."longestStreak",
      COUNT(uc.id)::int AS "uniqueCards",
      COUNT(*) FILTER (WHERE c.rarity = 'UR')::int AS "uniqueUr",
      COUNT(*) FILTER (WHERE c.rarity = 'SSR')::int AS "uniqueSsr",
      COALESCE(SUM(uc.quantity), 0)::int AS "totalCopies"
    FROM "User" u
    INNER JOIN "UserCard" uc ON uc."userId" = u.id
    INNER JOIN "Card" c ON c.id = uc."cardId"
    GROUP BY u.id, u.name, u."isProfilePublic", u."longestStreak"
    ORDER BY
      "uniqueCards" DESC,
      "uniqueUr" DESC,
      "uniqueSsr" DESC,
      "totalCopies" DESC,
      u.id ASC
  `;

  const ranked: LeaderboardEntryDTO[] = rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row.id,
    displayName: formatDisplayName(row.name, row.id),
    isProfilePublic: row.isProfilePublic,
    profileHref: row.isProfilePublic ? `/profile/${row.id}` : null,
    isViewer: viewerUserId === row.id,
    uniqueCards: Number(row.uniqueCards),
    uniqueUr: Number(row.uniqueUr),
    uniqueSsr: Number(row.uniqueSsr),
    totalCopies: Number(row.totalCopies),
    longestStreak: Number(row.longestStreak),
  }));

  const viewerEntry = viewerUserId
    ? ranked.find((entry) => entry.userId === viewerUserId) ?? null
    : null;

  return {
    entries: ranked.slice(0, limit),
    viewerEntry,
    totalRankedPlayers: ranked.length,
  };
}
