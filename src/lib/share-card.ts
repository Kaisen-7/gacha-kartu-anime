import type { RarityValue } from "./gacha-rates";

export type ShareCardResult = "shared" | "copied" | "cancelled" | "failed";

export interface ShareableCardInput {
  name: string;
  series: string;
  rarity: RarityValue;
}

/**
 * Only UR and SSR cards expose the Share button to keep R/SR UI clean.
 */
export function isShareableRarity(rarity: RarityValue): boolean {
  return rarity === "UR" || rarity === "SSR";
}

/**
 * Builds the localized share payload for UR/SSR pulls pointing to the public /gacha page.
 */
export function buildCardSharePayload(
  card: ShareableCardInput,
  originUrl: string
): { title: string; text: string; url: string } {
  const cleanOrigin = originUrl.replace(/\/+$/, "");
  const url = `${cleanOrigin}/gacha`;
  const title = `Kartu ${card.rarity} ${card.name} — AnimeCard Gacha`;
  const text = `Aku baru saja mendapatkan kartu ${card.rarity} ${card.name} (${card.series}) di AnimeCard Gacha!`;

  return { title, text, url };
}

/**
 * Shares a UR/SSR card using the Web Share API with automatic clipboard fallback.
 */
export async function shareRareCard(
  card: ShareableCardInput
): Promise<ShareCardResult> {
  if (typeof window === "undefined") {
    return "failed";
  }

  const payload = buildCardSharePayload(card, window.location.origin);

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share(payload);
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall through to clipboard fallback when Web Share is rejected/unsupported
    }
  }

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(`${payload.text} ${payload.url}`);
      return "copied";
    } catch {
      return "failed";
    }
  }

  return "failed";
}
