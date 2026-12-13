export const ETERNAL_LEGENDS_BANNER_ID = "banner-eternal-legends" as const;

export const ETERNAL_LEGENDS_ROTATION_DAYS = 3;

export const ETERNAL_LEGENDS_ROTATION_GROUPS = [
  [
    "card-frieren-ur",
    "card-gojo-ur",
    "card-sukuna-ur",
    "card-levi-ur",
  ],
  [
    "card-luffy-ur",
    "card-naruto-ur",
    "card-goku-ur",
    "card-tanjiro-ur",
  ],
  [
    "card-ichigo-ur",
    "card-saitama-ur",
    "card-gon-ur",
    "card-asta-ur",
  ],
] as const;

export const ETERNAL_LEGENDS_ALL_UR_IDS: readonly string[] =
  ETERNAL_LEGENDS_ROTATION_GROUPS.flat();

const GROUP_LABELS = ["A", "B", "C"] as const;

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Anchor rotasi: 2026-12-13 00:00:00 WIB (2026-12-12T17:00:00.000Z).
 * Dihitung dalam indeks hari kalender UTC+7 sejak Unix epoch.
 */
const ANCHOR_WIB_DAY_INDEX = Math.floor(
  Date.UTC(2026, 11, 13) / DAY_MS
);

const WIB_ROTATION_DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export type RotationGroupIndex = 0 | 1 | 2;
export type RotationGroupLabel = (typeof GROUP_LABELS)[RotationGroupIndex];

export interface EternalLegendsRotationInfo {
  groupIndex: RotationGroupIndex;
  groupLabel: RotationGroupLabel;
  featuredIds: string[];
  nextRotationDate: Date;
  nextRotationIso: string;
  nextRotationWibDateKey: string;
  nextRotationWibLabel: string;
  remainingDays: number;
}

function getWibDayIndex(now: Date): number {
  return Math.floor((now.getTime() + WIB_OFFSET_MS) / DAY_MS);
}

/**
 * Mengecek apakah ID banner adalah banner permanen Eternal Legends.
 */
export function isEternalLegendsBanner(
  bannerId: string | null | undefined
): boolean {
  return bannerId === ETERNAL_LEGENDS_BANNER_ID;
}

/**
 * Mengembalikan informasi lengkap rotasi featured UR banner Eternal Legends
 * berdasarkan tanggal kalender WIB (UTC+7), berganti tiap 3 hari kalender.
 */
export function getRotationInfo(
  now: Date = new Date()
): EternalLegendsRotationInfo {
  const currentWibDayIndex = getWibDayIndex(now);
  const daysSinceAnchor = currentWibDayIndex - ANCHOR_WIB_DAY_INDEX;
  const periodIndex = Math.floor(
    daysSinceAnchor / ETERNAL_LEGENDS_ROTATION_DAYS
  );
  const groupCount = ETERNAL_LEGENDS_ROTATION_GROUPS.length;
  const groupIndex = (((periodIndex % groupCount) + groupCount) %
    groupCount) as RotationGroupIndex;

  const nextPeriodWibDayIndex =
    ANCHOR_WIB_DAY_INDEX + (periodIndex + 1) * ETERNAL_LEGENDS_ROTATION_DAYS;
  const nextRotationUtcMs = nextPeriodWibDayIndex * DAY_MS - WIB_OFFSET_MS;
  const nextRotationDate = new Date(nextRotationUtcMs);
  const nextRotationWibDateKey = new Date(nextPeriodWibDayIndex * DAY_MS)
    .toISOString()
    .slice(0, 10);

  return {
    groupIndex,
    groupLabel: GROUP_LABELS[groupIndex],
    featuredIds: [...ETERNAL_LEGENDS_ROTATION_GROUPS[groupIndex]],
    nextRotationDate,
    nextRotationIso: nextRotationDate.toISOString(),
    nextRotationWibDateKey,
    nextRotationWibLabel: `${WIB_ROTATION_DATE_FORMATTER.format(nextRotationDate)} WIB`,
    remainingDays: nextPeriodWibDayIndex - currentWibDayIndex,
  };
}

/**
 * Mengembalikan daftar 4 ID kartu UR featured untuk tanggal kalender WIB saat ini.
 */
export function getFeaturedUrIds(now: Date = new Date()): string[] {
  return getRotationInfo(now).featuredIds;
}
