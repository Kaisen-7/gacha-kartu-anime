import type { Prisma } from "@prisma/client";

export type BannerLifecycleStatus = "upcoming" | "active" | "ended";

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
 * Builds a Prisma where filter matching scheduled banners that have not started yet
 * (`isActive = true` and `startDate > now`).
 */
export function buildUpcomingBannerWhere(
  now: Date = new Date()
): Prisma.BannerWhereInput {
  return {
    isActive: true,
    startDate: { gt: now },
  };
}

/**
 * Builds a Prisma where filter matching banners that have already started (`startDate <= now`).
 * Used by history filters so future scheduled banners are never leaked before launch,
 * while ended event banners remain selectable for historical pulls.
 */
export function buildStartedBannerWhere(
  now: Date = new Date()
): Prisma.BannerWhereInput {
  return {
    startDate: { lte: now },
  };
}

/**
 * Determines the lifecycle status of a banner at the given timestamp.
 */
export function getBannerLifecycleStatus(
  banner: {
    isActive: boolean;
    startDate: Date;
    endDate: Date | null;
  },
  now: Date = new Date()
): BannerLifecycleStatus {
  if (!banner.isActive) return "ended";
  const nowMs = now.getTime();
  if (banner.startDate.getTime() > nowMs) return "upcoming";
  if (banner.endDate !== null && banner.endDate.getTime() <= nowMs) {
    return "ended";
  }
  return "active";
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
  return getBannerLifecycleStatus(banner, now) === "active";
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

/**
 * Formats countdown duration until `startDateIso` in concise Indonesian,
 * or `null` if already started or invalid.
 */
export function formatBannerStartsIn(
  startDateIso: string,
  now: Date = new Date()
): string | null {
  const startMs = Date.parse(startDateIso);
  if (Number.isNaN(startMs)) return null;

  const diffMs = startMs - now.getTime();
  if (diffMs <= 0) return null;

  const totalMinutes = Math.floor(diffMs / 60_000);
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const minutes = totalMinutes % 60;

  if (days >= 7) {
    return `Mulai dalam ${days} hari`;
  }
  if (days >= 1) {
    return hours > 0
      ? `Mulai dalam ${days}h ${hours}j`
      : `Mulai dalam ${days} hari`;
  }
  if (totalHours >= 1) {
    return minutes > 0
      ? `Mulai dalam ${totalHours}j ${minutes}m`
      : `Mulai dalam ${totalHours} jam`;
  }
  return `Mulai dalam ${Math.max(1, totalMinutes)} menit`;
}

const WIB_BANNER_DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * Formats an ISO timestamp into a concise WIB schedule label (e.g. "19 Des 2026, 00.00 WIB").
 */
export function formatBannerStartDateWib(startDateIso: string): string {
  const date = new Date(startDateIso);
  if (Number.isNaN(date.getTime())) return "";
  return `${WIB_BANNER_DATE_FORMATTER.format(date)} WIB`;
}
