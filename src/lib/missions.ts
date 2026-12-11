import { getWibDateKey } from "@/lib/daily-limit";

export type MissionMetric =
  | "dailyPulls"
  | "totalPulls"
  | "uniqueCards"
  | "uniqueSsr"
  | "uniqueUr"
  | "longestStreak";

export interface MissionDefinition {
  id: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  rewardPulls: number;
}

export type MissionStatus = "locked" | "claimable" | "claimed";

export interface EvaluatedMissionItem extends MissionDefinition {
  progress: number;
  status: MissionStatus;
}

export interface MissionProgressMetrics {
  dailyPulls: number;
  totalPulls: number;
  uniqueCards: number;
  uniqueSsr: number;
  uniqueUr: number;
  longestStreak: number;
}

export interface MissionEvaluationInput {
  metrics: MissionProgressMetrics;
  claimedDailyIds: string[];
  claimedAchievementIds: string[];
}

export const DAILY_MISSIONS: readonly MissionDefinition[] = [
  {
    id: "daily-pull-1",
    title: "Pemanasan Summon",
    description: "Lakukan 1x pull pada hari ini (reset 00:00 WIB).",
    metric: "dailyPulls",
    target: 1,
    rewardPulls: 1,
  },
  {
    id: "daily-pull-10",
    title: "Penjelajah Banner",
    description: "Lakukan 10x pull pada hari ini (reset 00:00 WIB).",
    metric: "dailyPulls",
    target: 10,
    rewardPulls: 2,
  },
  {
    id: "daily-pull-30",
    title: "Kolektor Berdedikasi",
    description: "Lakukan 30x pull pada hari ini (reset 00:00 WIB).",
    metric: "dailyPulls",
    target: 30,
    rewardPulls: 3,
  },
];

export const ACHIEVEMENTS: readonly MissionDefinition[] = [
  {
    id: "ach-pull-1",
    title: "Langkah Pertama",
    description: "Lakukan 1x pull sepanjang masa.",
    metric: "totalPulls",
    target: 1,
    rewardPulls: 1,
  },
  {
    id: "ach-pull-100",
    title: "Seratus Panggilan",
    description: "Capai total 100 pull sepanjang masa.",
    metric: "totalPulls",
    target: 100,
    rewardPulls: 5,
  },
  {
    id: "ach-pull-500",
    title: "Veteran Gacha",
    description: "Capai total 500 pull sepanjang masa.",
    metric: "totalPulls",
    target: 500,
    rewardPulls: 10,
  },
  {
    id: "ach-unique-20",
    title: "Kolektor Pemula",
    description: "Kumpulkan 20 kartu unik di inventaris.",
    metric: "uniqueCards",
    target: 20,
    rewardPulls: 3,
  },
  {
    id: "ach-unique-50",
    title: "Arsiparis Anime",
    description: "Kumpulkan 50 kartu unik di inventaris.",
    metric: "uniqueCards",
    target: 50,
    rewardPulls: 5,
  },
  {
    id: "ach-unique-100",
    title: "Pustakawan Agung",
    description: "Kumpulkan 100 kartu unik di inventaris.",
    metric: "uniqueCards",
    target: 100,
    rewardPulls: 10,
  },
  {
    id: "ach-ssr-10",
    title: "Pemburu Bintang SSR",
    description: "Miliki 10 kartu SSR unik.",
    metric: "uniqueSsr",
    target: 10,
    rewardPulls: 5,
  },
  {
    id: "ach-ur-3",
    title: "Puncak Kelangkaan UR",
    description: "Miliki 3 kartu UR unik.",
    metric: "uniqueUr",
    target: 3,
    rewardPulls: 8,
  },
  {
    id: "ach-streak-7",
    title: "Konsistensi Seminggu",
    description: "Capai streak harian terpanjang 7 hari.",
    metric: "longestStreak",
    target: 7,
    rewardPulls: 5,
  },
];

export const DAILY_MISSION_MAP = new Map(
  DAILY_MISSIONS.map((m) => [m.id, m])
);

export const ACHIEVEMENT_MAP = new Map(
  ACHIEVEMENTS.map((a) => [a.id, a])
);

/**
 * Returns the UTC Date representing 00:00:00.000 WIB for the given timestamp's WIB calendar day.
 */
export function getWibDayStartUtc(now: Date = new Date()): Date {
  const wibKey = getWibDateKey(now);
  return new Date(`${wibKey}T00:00:00.000+07:00`);
}

function evaluateList(
  defs: readonly MissionDefinition[],
  metrics: MissionProgressMetrics,
  claimedSet: Set<string>
): EvaluatedMissionItem[] {
  return defs.map((def) => {
    const rawProgress = Math.max(0, metrics[def.metric] ?? 0);
    const progress = Math.min(rawProgress, def.target);
    let status: MissionStatus = "locked";
    if (claimedSet.has(def.id)) {
      status = "claimed";
    } else if (rawProgress >= def.target) {
      status = "claimable";
    }
    return {
      ...def,
      progress,
      status,
    };
  });
}

/**
 * Evaluates daily missions and lifetime achievements into UI-ready items with lock/claim status.
 */
export function evaluateMissionProgress(input: MissionEvaluationInput): {
  dailyMissions: EvaluatedMissionItem[];
  achievements: EvaluatedMissionItem[];
} {
  const claimedDailySet = new Set(input.claimedDailyIds);
  const claimedAchievementSet = new Set(input.claimedAchievementIds);

  return {
    dailyMissions: evaluateList(DAILY_MISSIONS, input.metrics, claimedDailySet),
    achievements: evaluateList(
      ACHIEVEMENTS,
      input.metrics,
      claimedAchievementSet
    ),
  };
}
