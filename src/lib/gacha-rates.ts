export type RarityValue = "R" | "SR" | "SSR" | "UR";

export const GACHA_RATES: Record<RarityValue, number> = {
  UR: 0.003,
  SSR: 0.015,
  SR: 0.082,
  R: 0.9,
} as const;

export const SOFT_PITY_START = 120;
export const HARD_PITY = 150;
export const SPARK_THRESHOLD = 300;
export const DAILY_PULL_LIMIT = 100;
export const DUPE_POINTS_PER_PULL = 100;

export const DUPE_CONVERSION_POINTS: Record<RarityValue, number> = {
  R: 20,
  SR: 100,
  SSR: 500,
  UR: 1500,
} as const;

export const STREAK_BONUS_PER_DAY = 2;
export const STREAK_MAX_BONUS_PULLS = 10;

export interface RarityThresholds {
  ur: number;
  ssr: number;
  sr: number;
  r: number;
}

export interface PullRollResult {
  rarity: RarityValue;
  isRateUpWin: boolean;
  pityAfter: number;
}

export interface PullBatchResult {
  pulls: PullRollResult[];
  endPity: number;
  endGuaranteed: boolean;
}

export interface SparkProgressSnapshot {
  sparkPoints: number;
  threshold: number;
  remainingToSpark: number;
  progressPct: number;
  hasTarget: boolean;
  canRedeem: boolean;
  redeemableCount: number;
}

/**
 * Pure helper to evaluate per-banner Wishlist / Spark progress.
 * Points accumulate on every pull independent of pity 120/150 and 50/50,
 * and are only deducted by SPARK_THRESHOLD when redeemed.
 */
export function evaluateSparkProgress(options: {
  sparkPoints: number;
  sparkTargetCardId: string | null | undefined;
  threshold?: number;
}): SparkProgressSnapshot {
  const threshold =
    options.threshold && options.threshold > 0
      ? Math.floor(options.threshold)
      : SPARK_THRESHOLD;
  const sparkPoints = Math.max(0, Math.floor(options.sparkPoints));
  const hasTarget = Boolean(options.sparkTargetCardId);
  const remainingToSpark = Math.max(0, threshold - sparkPoints);
  const progressPct = Math.min(
    100,
    Math.round((sparkPoints / threshold) * 100)
  );
  const redeemableCount = Math.floor(sparkPoints / threshold);
  const canRedeem = hasTarget && sparkPoints >= threshold;

  return {
    sparkPoints,
    threshold,
    remainingToSpark,
    progressPct,
    hasTarget,
    canRedeem,
    redeemableCount,
  };
}

/**
 * Compute effective drop rates for a given 1-based pity pull number.
 * Pulls 1..119 use base rates; pulls 120..149 ramp UR probability linearly; pull 150 is 100% UR.
 */
export function getRatesForPity(nextPityCount: number): RarityThresholds {
  if (nextPityCount >= HARD_PITY) {
    return { ur: 1, ssr: 0, sr: 0, r: 0 };
  }

  let ur = GACHA_RATES.UR;
  if (nextPityCount >= SOFT_PITY_START) {
    const totalRampSteps = HARD_PITY - (SOFT_PITY_START - 1);
    const currentStep = nextPityCount - (SOFT_PITY_START - 1);
    ur = GACHA_RATES.UR + (currentStep / totalRampSteps) * (1 - GACHA_RATES.UR);
  }

  const remaining = 1 - ur;
  const nonUrBaseTotal = GACHA_RATES.SSR + GACHA_RATES.SR + GACHA_RATES.R;
  const scale = remaining / nonUrBaseTotal;

  const ssr = GACHA_RATES.SSR * scale;
  const sr = GACHA_RATES.SR * scale;
  const r = Math.max(0, remaining - ssr - sr);

  return { ur, ssr, sr, r };
}

/**
 * Determine a single pull rarity from a uniform random number in [0, 1) and current pity count.
 */
export function rollSingleRarity(
  nextPityCount: number,
  randomFraction: number
): RarityValue {
  const rates = getRatesForPity(nextPityCount);

  if (randomFraction < rates.ur) {
    return "UR";
  }
  if (randomFraction < rates.ur + rates.ssr) {
    return "SSR";
  }
  if (randomFraction < rates.ur + rates.ssr + rates.sr) {
    return "SR";
  }
  return "R";
}

/**
 * Pure gacha batch simulator (1x or 10x) supporting soft/hard pity, 10-pull SR guarantee, and 50/50 Rate Up.
 */
export function simulatePullBatch(options: {
  count: 1 | 10;
  startPity: number;
  startGuaranteed: boolean;
  randomFn: () => number;
}): PullBatchResult {
  const { count, startPity, startGuaranteed, randomFn } = options;
  let currentPity = startPity;
  let currentGuaranteed = startGuaranteed;
  let hasSrOrHigher = false;
  const pulls: PullRollResult[] = [];

  for (let i = 0; i < count; i++) {
    const nextPity = currentPity + 1;
    let rarity = rollSingleRarity(nextPity, randomFn());

    const isLastOfTen = count === 10 && i === 9;
    if (isLastOfTen && !hasSrOrHigher && rarity === "R") {
      rarity = "SR";
    }

    if (rarity === "SR" || rarity === "SSR" || rarity === "UR") {
      hasSrOrHigher = true;
    }

    let isRateUpWin = false;
    if (rarity === "UR") {
      isRateUpWin = currentGuaranteed ? true : randomFn() < 0.5;
      currentGuaranteed = !isRateUpWin;
      currentPity = 0;
    } else {
      currentPity = nextPity;
    }

    pulls.push({
      rarity,
      isRateUpWin,
      pityAfter: currentPity,
    });
  }

  return {
    pulls,
    endPity: currentPity,
    endGuaranteed: currentGuaranteed,
  };
}
