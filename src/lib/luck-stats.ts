import { GACHA_RATES } from "@/lib/gacha-rates";

export const LUCK_MIN_PULLS_FOR_VERDICT = 30;
export const OFFICIAL_UR_RATE_PCT = Number((GACHA_RATES.UR * 100).toFixed(2)); // 0.3
export const OFFICIAL_SSR_RATE_PCT = Number((GACHA_RATES.SSR * 100).toFixed(2)); // 1.5
// Effective long-run UR rate considering Soft Pity (120) & Hard Pity (150) is ~0.78-0.80%
const EFFECTIVE_UR_BENCHMARK_PCT = 0.8;

export type LuckVerdictTone = "emerald" | "cyan" | "indigo" | "amber" | "rose";

export interface LuckVerdict {
  label: string;
  description: string;
  tone: LuckVerdictTone;
}

export interface SeriesPullStat {
  series: string;
  count: number;
  pct: number;
}

export interface BannerPullStat {
  bannerId: string;
  bannerTitle: string;
  count: number;
  pct: number;
}

export interface LuckStatsInput {
  totalPulls: number;
  urCount: number;
  ssrCount: number;
  srCount: number;
  /** 1-based chronological pull indices where a UR occurred (sorted ascending). */
  urPositions: number[];
  topSeries: Array<{ series: string; count: number }>;
  topBanners: Array<{ bannerId: string; bannerTitle: string; count: number }>;
}

export interface LuckStatsResult {
  totalPulls: number;
  urCount: number;
  ssrCount: number;
  srCount: number;
  rCount: number;
  actualUrRatePct: number;
  officialUrRatePct: number;
  urRateDeltaPct: number;
  actualSsrRatePct: number;
  officialSsrRatePct: number;
  ssrRateDeltaPct: number;
  avgPullsPerUr: number | null;
  fastestUrGap: number | null;
  pullsSinceLastUr: number;
  topSeries: SeriesPullStat[];
  topBanners: BannerPullStat[];
  hasEnoughDataForVerdict: boolean;
  minPullsForVerdict: number;
  pullsNeededForVerdict: number;
  verdict: LuckVerdict | null;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function evaluateLuckVerdict(
  actualUrRatePct: number,
  actualSsrRatePct: number
): LuckVerdict {
  const urRatio = actualUrRatePct / EFFECTIVE_UR_BENCHMARK_PCT;
  const ssrRatio = actualSsrRatePct / OFFICIAL_SSR_RATE_PCT;
  const compositeScore = urRatio * 0.6 + ssrRatio * 0.4;

  if (compositeScore >= 1.45) {
    return {
      label: "Diberkati Dewa Gacha",
      description:
        "Hoki jauh di atas rata-rata! Tarikan UR dan SSR Anda melampaui ekspektasi statistik.",
      tone: "emerald",
    };
  }
  if (compositeScore >= 1.15) {
    return {
      label: "Tangan Wangi",
      description:
        "Performa summon yang manis — sedikit di atas rata-rata ekspektasi jangka panjang.",
      tone: "cyan",
    };
  }
  if (compositeScore >= 0.85) {
    return {
      label: "Seimbang Sesuai Takdir",
      description:
        "Rate aktual Anda selaras dengan kurva probabilitas resmi dan mekanik soft/hard pity.",
      tone: "indigo",
    };
  }
  if (compositeScore >= 0.55) {
    return {
      label: "Pejuang Pity",
      description:
        "Agak seret belakangan ini, namun setiap summon tetap mendorong progres soft & hard pity.",
      tone: "amber",
    };
  }
  return {
    label: "Ujian Kesabaran",
    description:
      "RNG sedang menguji kesabaran Anda — semoga rentetan UR segera menyusul!",
    tone: "rose",
  };
}

/**
 * Pure computation for the personal Luck Meter / Pull Analytics panel on /history.
 * Playful verdict is strictly gated to totalPulls >= 30 to avoid misleading small-sample labels.
 */
export function computeLuckStats(input: LuckStatsInput): LuckStatsResult {
  const totalPulls = Math.max(0, Math.floor(input.totalPulls));
  const urCount = Math.max(0, Math.floor(input.urCount));
  const ssrCount = Math.max(0, Math.floor(input.ssrCount));
  const srCount = Math.max(0, Math.floor(input.srCount));
  const rCount = Math.max(0, totalPulls - urCount - ssrCount - srCount);

  const actualUrRatePct =
    totalPulls > 0 ? roundTo((urCount / totalPulls) * 100, 2) : 0;
  const actualSsrRatePct =
    totalPulls > 0 ? roundTo((ssrCount / totalPulls) * 100, 2) : 0;

  const urRateDeltaPct = roundTo(actualUrRatePct - OFFICIAL_UR_RATE_PCT, 2);
  const ssrRateDeltaPct = roundTo(actualSsrRatePct - OFFICIAL_SSR_RATE_PCT, 2);

  // Sanitize & sort 1-based UR chronological positions
  const sortedPositions = input.urPositions
    .filter((pos) => Number.isFinite(pos) && pos >= 1 && pos <= totalPulls)
    .map((pos) => Math.floor(pos))
    .sort((a, b) => a - b);

  let avgPullsPerUr: number | null = null;
  let fastestUrGap: number | null = null;
  let pullsSinceLastUr = totalPulls;

  if (sortedPositions.length > 0) {
    const gaps: number[] = [];
    let prev = 0;
    for (const pos of sortedPositions) {
      gaps.push(Math.max(1, pos - prev));
      prev = pos;
    }
    const totalGap = gaps.reduce((sum, g) => sum + g, 0);
    avgPullsPerUr = roundTo(totalGap / gaps.length, 1);
    fastestUrGap = Math.min(...gaps);
    pullsSinceLastUr = Math.max(
      0,
      totalPulls - sortedPositions[sortedPositions.length - 1]
    );
  }

  const topSeries: SeriesPullStat[] = input.topSeries
    .slice(0, 3)
    .map((item) => ({
      series: item.series,
      count: Math.max(0, Math.floor(item.count)),
      pct:
        totalPulls > 0
          ? roundTo((Math.max(0, item.count) / totalPulls) * 100, 1)
          : 0,
    }));

  const topBanners: BannerPullStat[] = input.topBanners
    .slice(0, 3)
    .map((item) => ({
      bannerId: item.bannerId,
      bannerTitle: item.bannerTitle,
      count: Math.max(0, Math.floor(item.count)),
      pct:
        totalPulls > 0
          ? roundTo((Math.max(0, item.count) / totalPulls) * 100, 1)
          : 0,
    }));

  const hasEnoughDataForVerdict = totalPulls >= LUCK_MIN_PULLS_FOR_VERDICT;
  const pullsNeededForVerdict = Math.max(
    0,
    LUCK_MIN_PULLS_FOR_VERDICT - totalPulls
  );
  const verdict = hasEnoughDataForVerdict
    ? evaluateLuckVerdict(actualUrRatePct, actualSsrRatePct)
    : null;

  return {
    totalPulls,
    urCount,
    ssrCount,
    srCount,
    rCount,
    actualUrRatePct,
    officialUrRatePct: OFFICIAL_UR_RATE_PCT,
    urRateDeltaPct,
    actualSsrRatePct,
    officialSsrRatePct: OFFICIAL_SSR_RATE_PCT,
    ssrRateDeltaPct,
    avgPullsPerUr,
    fastestUrGap,
    pullsSinceLastUr,
    topSeries,
    topBanners,
    hasEnoughDataForVerdict,
    minPullsForVerdict: LUCK_MIN_PULLS_FOR_VERDICT,
    pullsNeededForVerdict,
    verdict,
  };
}
