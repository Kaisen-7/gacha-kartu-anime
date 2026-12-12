import type { RarityValue } from "./gacha-rates";

export type SeriesSetStatus = "locked" | "claimable" | "claimed";

export type SeriesSetTier = 1 | 2 | 3 | 4;

export interface SeriesCatalogCardInput {
  id: string;
  series: string;
  rarity: RarityValue;
  isLimited: boolean;
}

export interface EvaluatedSeriesSet {
  seriesName: string;
  tier: SeriesSetTier;
  rewardPulls: number;
  status: SeriesSetStatus;
  /** Number of required (non-excluded) cards owned by the user. */
  ownedRequiredCount: number;
  /** Total number of required (non-excluded) cards needed to complete the set. */
  requiredTotalCount: number;
  /** Number of all cards in this series owned by the user (including archived limited cards). */
  ownedAllCount: number;
  /** Total cards in catalog belonging to this series. */
  totalCatalogCount: number;
  /** Number of limited cards currently excluded because they are not in any active banner. */
  excludedLimitedCount: number;
  /** True when all cards in the series are currently excluded limited cards (cannot be claimed). */
  isUnavailable: boolean;
  /** Number of UR cards counted toward this set's tier. */
  urCount: number;
}

/**
 * Computes tiered set completion reward (Keputusan 4 Opsi B):
 * - Tier 4 (+15): >= 7 cards OR >= 2 UR
 * - Tier 3 (+12): >= 1 UR AND >= 5 cards
 * - Tier 2 (+8):  (0 UR AND >= 5 cards) OR (1 UR AND <= 4 cards)
 * - Tier 1 (+5):  0 UR AND <= 4 cards
 */
export function computeSeriesSetReward(
  cardCount: number,
  urCount: number
): { tier: SeriesSetTier; rewardPulls: number } {
  if (cardCount >= 7 || urCount >= 2) {
    return { tier: 4, rewardPulls: 15 };
  }
  if (urCount >= 1 && cardCount >= 5) {
    return { tier: 3, rewardPulls: 12 };
  }
  if (cardCount >= 5 || urCount >= 1) {
    return { tier: 2, rewardPulls: 8 };
  }
  return { tier: 1, rewardPulls: 5 };
}

/**
 * Pure evaluator for all anime series completion sets.
 *
 * Rules:
 * - Limited cards (`isLimited: true`) that are NOT present in any currently active banner
 *   are excluded from completion requirements so new players are never permanently locked out.
 * - A series whose entire card pool is excluded (`requiredTotalCount === 0`, e.g., an upcoming
 *   seasonal event series before its launch date) can NEVER be `"claimable"` and is marked
 *   `isUnavailable: true` (unless already previously claimed).
 */
export function evaluateSeriesSets(
  catalogCards: readonly SeriesCatalogCardInput[],
  ownedCardIds: Iterable<string>,
  claimedSeriesNames: Iterable<string>,
  activeBannerCardIds: Iterable<string>
): EvaluatedSeriesSet[] {
  const ownedSet = new Set(ownedCardIds);
  const claimedSet = new Set(claimedSeriesNames);
  const activeCardSet = new Set(activeBannerCardIds);

  const grouped = new Map<string, SeriesCatalogCardInput[]>();
  for (const card of catalogCards) {
    const bucket = grouped.get(card.series);
    if (bucket) {
      bucket.push(card);
    } else {
      grouped.set(card.series, [card]);
    }
  }

  const results: EvaluatedSeriesSet[] = [];

  for (const [seriesName, cards] of grouped.entries()) {
    const requiredCards: SeriesCatalogCardInput[] = [];
    let excludedLimitedCount = 0;
    let ownedAllCount = 0;

    for (const card of cards) {
      const isOwned = ownedSet.has(card.id);
      if (isOwned) {
        ownedAllCount += 1;
      }
      if (card.isLimited && !activeCardSet.has(card.id)) {
        excludedLimitedCount += 1;
      } else {
        requiredCards.push(card);
      }
    }

    const requiredTotalCount = requiredCards.length;
    const isUnavailable = requiredTotalCount === 0;
    let ownedRequiredCount = 0;
    for (const card of requiredCards) {
      if (ownedSet.has(card.id)) {
        ownedRequiredCount += 1;
      }
    }

    const tierBasisCards = isUnavailable ? cards : requiredCards;
    const urCount = tierBasisCards.filter((c) => c.rarity === "UR").length;
    const { tier, rewardPulls } = computeSeriesSetReward(
      tierBasisCards.length,
      urCount
    );

    let status: SeriesSetStatus;
    if (claimedSet.has(seriesName)) {
      status = "claimed";
    } else if (!isUnavailable && ownedRequiredCount >= requiredTotalCount) {
      status = "claimable";
    } else {
      status = "locked";
    }

    results.push({
      seriesName,
      tier,
      rewardPulls,
      status,
      ownedRequiredCount,
      requiredTotalCount,
      ownedAllCount,
      totalCatalogCount: cards.length,
      excludedLimitedCount,
      isUnavailable,
      urCount,
    });
  }

  results.sort((a, b) => a.seriesName.localeCompare(b.seriesName, "id-ID"));
  return results;
}

export interface CompletedSeriesBadge {
  seriesName: string;
  tier: SeriesSetTier;
  isClaimed: boolean;
}

/**
 * Extracts completed series badges for Public Profile display from evaluated series sets
 * (includes any series already claimed OR currently complete with active requirements).
 */
export function extractCompletedSeriesBadges(
  evaluatedSets: readonly EvaluatedSeriesSet[]
): CompletedSeriesBadge[] {
  return evaluatedSets
    .filter((set) => set.status === "claimed" || set.status === "claimable")
    .map((set) => ({
      seriesName: set.seriesName,
      tier: set.tier,
      isClaimed: set.status === "claimed",
    }));
}
