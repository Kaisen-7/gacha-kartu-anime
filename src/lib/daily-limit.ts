import {
  DAILY_PULL_LIMIT,
  DUPE_CONVERSION_POINTS,
  DUPE_POINTS_PER_PULL,
  STREAK_BONUS_PER_DAY,
  STREAK_MAX_BONUS_PULLS,
  type RarityValue,
} from "./gacha-rates";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface DailyLimitSnapshot {
  todayWibKey: string;
  dailyUsed: number;
  dailyRemaining: number;
  dailyLimit: number;
  bonusPulls: number;
  totalAvailable: number;
  dupePoints: number;
  pointsPerPull: number;
  currentStreak: number;
  longestStreak: number;
  streakActiveToday: boolean;
  nextStreakBonusPulls: number;
}

export interface DailyLimitInput {
  dailyPullDate: string | null;
  dailyPullsUsed: number;
  bonusPulls: number;
  dupePoints: number;
  currentStreak?: number;
  longestStreak?: number;
  lastStreakDate?: string | null;
  now?: Date;
}

/**
 * Returns the calendar date key (YYYY-MM-DD) in Asia/Jakarta (UTC+7 / WIB).
 */
export function getWibDateKey(date: Date = new Date()): string {
  const wibEpoch = date.getTime() + WIB_OFFSET_MS;
  return new Date(wibEpoch).toISOString().slice(0, 10);
}

/**
 * Returns the previous calendar date key (YYYY-MM-DD) in WIB, safe across month/year/leap-year boundaries.
 */
export function getPreviousWibDateKey(wibDateKey: string): string {
  const [yearStr, monthStr, dayStr] = wibDateKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new Error(`Invalid WIB date key: ${wibDateKey}`);
  }

  const prevUtcMs = Date.UTC(year, month - 1, day) - DAY_MS;
  return new Date(prevUtcMs).toISOString().slice(0, 10);
}

/**
 * Computes effective daily pull quota, persistent bonus pulls, dupe points, and streak projection with lazy 00:00 WIB reset.
 */
export function computeDailyLimitState(input: DailyLimitInput): DailyLimitSnapshot {
  const todayWibKey = getWibDateKey(input.now);
  const yesterdayWibKey = getPreviousWibDateKey(todayWibKey);

  const isSameWibDay = input.dailyPullDate === todayWibKey;
  const dailyUsed = isSameWibDay
    ? Math.max(0, Math.min(DAILY_PULL_LIMIT, input.dailyPullsUsed))
    : 0;
  const dailyRemaining = Math.max(0, DAILY_PULL_LIMIT - dailyUsed);
  const bonusPulls = Math.max(0, input.bonusPulls);
  const dupePoints = Math.max(0, input.dupePoints);

  const rawStreak = Math.max(0, input.currentStreak ?? 0);
  const lastStreakDate = input.lastStreakDate ?? null;
  const streakActiveToday = lastStreakDate === todayWibKey;
  const streakContinues =
    streakActiveToday || lastStreakDate === yesterdayWibKey;
  const currentStreak = streakContinues ? rawStreak : 0;
  const longestStreak = Math.max(currentStreak, input.longestStreak ?? 0);
  const nextStreakDay = currentStreak + 1;
  const nextStreakBonusPulls = Math.min(
    nextStreakDay * STREAK_BONUS_PER_DAY,
    STREAK_MAX_BONUS_PULLS
  );

  return {
    todayWibKey,
    dailyUsed,
    dailyRemaining,
    dailyLimit: DAILY_PULL_LIMIT,
    bonusPulls,
    totalAvailable: dailyRemaining + bonusPulls,
    dupePoints,
    pointsPerPull: DUPE_POINTS_PER_PULL,
    currentStreak,
    longestStreak,
    streakActiveToday,
    nextStreakBonusPulls,
  };
}

/**
 * Evaluates and awards the daily WIB streak bonus once on the first successful pull of the calendar day.
 */
export function evaluateDailyStreakOnPull(input: {
  currentStreak: number;
  longestStreak: number;
  lastStreakDate: string | null;
  todayWibKey: string;
}): {
  nextStreak: number;
  nextLongestStreak: number;
  nextLastStreakDate: string;
  streakBonusPulls: number;
  streakIncremented: boolean;
} {
  const baseStreak = Math.max(0, input.currentStreak);
  const baseLongest = Math.max(baseStreak, input.longestStreak);

  if (input.lastStreakDate === input.todayWibKey) {
    return {
      nextStreak: baseStreak,
      nextLongestStreak: baseLongest,
      nextLastStreakDate: input.todayWibKey,
      streakBonusPulls: 0,
      streakIncremented: false,
    };
  }

  const yesterdayWibKey = getPreviousWibDateKey(input.todayWibKey);
  const nextStreak =
    input.lastStreakDate === yesterdayWibKey ? baseStreak + 1 : 1;
  const nextLongestStreak = Math.max(baseLongest, nextStreak);
  const streakBonusPulls = Math.min(
    nextStreak * STREAK_BONUS_PER_DAY,
    STREAK_MAX_BONUS_PULLS
  );

  return {
    nextStreak,
    nextLongestStreak,
    nextLastStreakDate: input.todayWibKey,
    streakBonusPulls,
    streakIncremented: true,
  };
}

/**
 * Deducts pull budget using daily quota first, then persistent bonus pulls.
 */
export function consumePullBudget(
  state: DailyLimitSnapshot,
  count: number
):
  | {
      ok: true;
      nextDailyUsed: number;
      nextBonusPulls: number;
      usedFromDaily: number;
      usedFromBonus: number;
    }
  | { ok: false; deficit: number } {
  if (!Number.isInteger(count) || count <= 0) {
    return { ok: false, deficit: 0 };
  }

  if (state.totalAvailable < count) {
    return { ok: false, deficit: count - state.totalAvailable };
  }

  const usedFromDaily = Math.min(state.dailyRemaining, count);
  const usedFromBonus = count - usedFromDaily;

  return {
    ok: true,
    nextDailyUsed: state.dailyUsed + usedFromDaily,
    nextBonusPulls: state.bonusPulls - usedFromBonus,
    usedFromDaily,
    usedFromBonus,
  };
}

/**
 * Converts duplicate cards into points and automatically turns each 100 points into +1 bonus pull.
 */
export function applyDuplicateConversion(
  currentBonusPulls: number,
  currentDupePoints: number,
  duplicateRarities: RarityValue[]
): {
  gainedPoints: number;
  gainedPulls: number;
  nextBonusPulls: number;
  nextDupePoints: number;
} {
  let gainedPoints = 0;
  for (const rarity of duplicateRarities) {
    gainedPoints += DUPE_CONVERSION_POINTS[rarity];
  }

  const totalPoints = Math.max(0, currentDupePoints) + gainedPoints;
  const gainedPulls = Math.floor(totalPoints / DUPE_POINTS_PER_PULL);
  const nextDupePoints = totalPoints % DUPE_POINTS_PER_PULL;
  const nextBonusPulls = Math.max(0, currentBonusPulls) + gainedPulls;

  return {
    gainedPoints,
    gainedPulls,
    nextBonusPulls,
    nextDupePoints,
  };
}

export interface WibResetCountdown {
  totalMs: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
  isUrgent: boolean;
}

const URGENT_RESET_WINDOW_MS = 3 * 60 * 60 * 1000;

/**
 * Returns the UTC timestamp (ms) of the next 00:00 WIB (Asia/Jakarta, UTC+7) reset.
 */
export function getNextWibMidnightUtcMs(now: Date = new Date()): number {
  const wibEpochMs = now.getTime() + WIB_OFFSET_MS;
  const nextWibMidnightMs = (Math.floor(wibEpochMs / DAY_MS) + 1) * DAY_MS;
  return nextWibMidnightMs - WIB_OFFSET_MS;
}

/**
 * Computes remaining time until the next 00:00 WIB reset and whether < 3 hours remain.
 */
export function getWibResetCountdown(
  now: Date = new Date()
): WibResetCountdown {
  const nextResetUtcMs = getNextWibMidnightUtcMs(now);
  const totalMs = Math.max(0, nextResetUtcMs - now.getTime());
  const totalSeconds = Math.floor(totalMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  const formatted = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const isUrgent = totalMs > 0 && totalMs <= URGENT_RESET_WINDOW_MS;

  return {
    totalMs,
    hours,
    minutes,
    seconds,
    formatted,
    isUrgent,
  };
}
