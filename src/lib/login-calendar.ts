export type LoginCalendarDayStatus = "claimed" | "claimable" | "upcoming";

export interface LoginCalendarRewardDay {
  dayIndex: number; // 1..7
  label: string;
  rewardPulls: number;
  isMilestone: boolean;
}

/**
 * 7-day cumulative login reward schedule (Keputusan 5 Opsi B):
 * Day 1..7 = +2, +3, +3, +4, +5, +6, +12 (Total +35 Bonus Pulls per 7-day cycle).
 */
export const LOGIN_CALENDAR_REWARDS: readonly LoginCalendarRewardDay[] = [
  { dayIndex: 1, label: "Hari 1", rewardPulls: 2, isMilestone: false },
  { dayIndex: 2, label: "Hari 2", rewardPulls: 3, isMilestone: false },
  { dayIndex: 3, label: "Hari 3", rewardPulls: 3, isMilestone: false },
  { dayIndex: 4, label: "Hari 4", rewardPulls: 4, isMilestone: false },
  { dayIndex: 5, label: "Hari 5", rewardPulls: 5, isMilestone: false },
  { dayIndex: 6, label: "Hari 6", rewardPulls: 6, isMilestone: false },
  { dayIndex: 7, label: "Hari 7", rewardPulls: 12, isMilestone: true },
] as const;

export const LOGIN_CALENDAR_CYCLE_LENGTH = LOGIN_CALENDAR_REWARDS.length;

export const LOGIN_CALENDAR_TOTAL_CYCLE_REWARD = LOGIN_CALENDAR_REWARDS.reduce(
  (sum, day) => sum + day.rewardPulls,
  0
);

export interface LoginCalendarClaimRecord {
  cycleNumber: number;
  dayIndex: number;
  wibDateKey: string;
  rewardPulls: number;
}

export interface EvaluatedLoginCalendarDay {
  dayIndex: number;
  label: string;
  rewardPulls: number;
  isMilestone: boolean;
  status: LoginCalendarDayStatus;
  claimedWibDateKey: string | null;
}

export interface EvaluatedLoginCalendarState {
  cycleNumber: number;
  todayWibKey: string;
  claimedToday: boolean;
  canClaimToday: boolean;
  nextClaimDayIndex: number | null;
  nextClaimRewardPulls: number;
  claimedCountInCycle: number;
  completedCyclesCount: number;
  totalCycleReward: number;
  days: EvaluatedLoginCalendarDay[];
}

export function getLoginCalendarRewardForDay(dayIndex: number): number {
  const entry = LOGIN_CALENDAR_REWARDS.find((d) => d.dayIndex === dayIndex);
  return entry ? entry.rewardPulls : 0;
}

/**
 * Pure evaluator for the 7-day cumulative login calendar (Keputusan 5 Opsi B).
 *
 * Rules:
 * - Cumulative (never resets when the user misses a WIB day).
 * - Maximum 1 claim per WIB calendar day (`wibDateKey`).
 * - When Day 7 is claimed on `todayWibKey`, the completed 7/7 cycle stays displayed for the
 *   rest of that WIB day (`canClaimToday = false`), and the next WIB day automatically begins
 *   `cycleNumber + 1` at Day 1.
 */
export function evaluateLoginCalendarState(
  claims: readonly LoginCalendarClaimRecord[],
  todayWibKey: string
): EvaluatedLoginCalendarState {
  const claimedToday = claims.some((c) => c.wibDateKey === todayWibKey);

  // Count fully completed cycles
  const daysByCycle = new Map<number, Map<number, string>>();
  let maxCycle = 0;

  for (const claim of claims) {
    if (claim.cycleNumber > maxCycle) {
      maxCycle = claim.cycleNumber;
    }
    let cycleMap = daysByCycle.get(claim.cycleNumber);
    if (!cycleMap) {
      cycleMap = new Map<number, string>();
      daysByCycle.set(claim.cycleNumber, cycleMap);
    }
    cycleMap.set(claim.dayIndex, claim.wibDateKey);
  }

  let completedCyclesCount = 0;
  for (const cycleMap of daysByCycle.values()) {
    if (cycleMap.size >= LOGIN_CALENDAR_CYCLE_LENGTH) {
      completedCyclesCount += 1;
    }
  }

  let activeCycle = 1;
  let activeCycleDays = new Map<number, string>();

  if (maxCycle > 0) {
    const latestMap = daysByCycle.get(maxCycle) ?? new Map<number, string>();
    const isLatestCycleComplete =
      latestMap.size >= LOGIN_CALENDAR_CYCLE_LENGTH;

    if (isLatestCycleComplete && !claimedToday) {
      // Automatically roll over to a fresh cycle on the next WIB day
      activeCycle = maxCycle + 1;
      activeCycleDays = new Map<number, string>();
    } else {
      activeCycle = maxCycle;
      activeCycleDays = latestMap;
    }
  }

  let nextClaimDayIndex: number | null = null;
  if (!claimedToday) {
    for (const rewardDay of LOGIN_CALENDAR_REWARDS) {
      if (!activeCycleDays.has(rewardDay.dayIndex)) {
        nextClaimDayIndex = rewardDay.dayIndex;
        break;
      }
    }
  }

  const canClaimToday = !claimedToday && nextClaimDayIndex !== null;
  const nextClaimRewardPulls =
    nextClaimDayIndex !== null
      ? getLoginCalendarRewardForDay(nextClaimDayIndex)
      : 0;

  const days: EvaluatedLoginCalendarDay[] = LOGIN_CALENDAR_REWARDS.map(
    (rewardDay) => {
      const claimedWibDateKey = activeCycleDays.get(rewardDay.dayIndex) ?? null;
      let status: LoginCalendarDayStatus;
      if (claimedWibDateKey !== null) {
        status = "claimed";
      } else if (canClaimToday && nextClaimDayIndex === rewardDay.dayIndex) {
        status = "claimable";
      } else {
        status = "upcoming";
      }

      return {
        dayIndex: rewardDay.dayIndex,
        label: rewardDay.label,
        rewardPulls: rewardDay.rewardPulls,
        isMilestone: rewardDay.isMilestone,
        status,
        claimedWibDateKey,
      };
    }
  );

  return {
    cycleNumber: activeCycle,
    todayWibKey,
    claimedToday,
    canClaimToday,
    nextClaimDayIndex,
    nextClaimRewardPulls,
    claimedCountInCycle: activeCycleDays.size,
    completedCyclesCount,
    totalCycleReward: LOGIN_CALENDAR_TOTAL_CYCLE_REWARD,
    days,
  };
}
