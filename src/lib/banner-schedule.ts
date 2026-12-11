import type { Prisma } from "@prisma/client";

/**
 * Builds a Prisma where filter matching banners that are active at the given timestamp
 * (`isActive = true`, `startDate <= now`, and either permanent `endDate = null` or `endDate > now`).
 */
export function buildActiveBannerWhere(
  now: Date = new Date()
): Prisma.BannerWhereInput {
  return {
    isActive: true,
    startDate: { lte: now },
    OR: [{ endDate: null }, { endDate: { gt: now } }],
  };
}

/**
 * Evaluates whether a banner record is currently within its active schedule window.
 */
export function isBannerWindowActive(
  banner: {
    isActive: boolean;
    startDate: Date;
    endDate: Date | null;
  },
  now: Date = new Date()
): boolean {
  if (!banner.isActive) return false;
  const nowMs = now.getTime();
  if (banner.startDate.getTime() > nowMs) return false;
  if (banner.endDate !== null && banner.endDate.getTime() <= nowMs) {
    return false;
  }
  return true;
}

/**
 * Formats remaining duration until `endDateIso` in concise Indonesian, or `null` if already ended/invalid.
 */
export function formatBannerRemainingTime(
  endDateIso: string,
  now: Date = new Date()
): string | null {
  const endMs = Date.parse(endDateIso);
  if (Number.isNaN(endMs)) return null;

  const diffMs = endMs - now.getTime();
  if (diffMs <= 0) return null;

  const totalMinutes = Math.floor(diffMs / 60_000);
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const minutes = totalMinutes % 60;

  if (days >= 7) {
    return `${days} hari lagi`;
  }
  if (days >= 1) {
    return hours > 0 ? `${days}h ${hours}j lagi` : `${days} hari lagi`;
  }
  if (totalHours >= 1) {
    return minutes > 0 ? `${totalHours}j ${minutes}m lagi` : `${totalHours} jam lagi`;
  }
  return `${Math.max(1, totalMinutes)} menit lagi`;
}
