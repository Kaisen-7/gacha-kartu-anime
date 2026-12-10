"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, FastForward, Share2, Sparkles, X } from "lucide-react";
import type { PullConversionSummary, PulledCardDTO } from "@/actions/gacha";
import type { RarityValue } from "@/lib/gacha-rates";
import { isShareableRarity, shareRareCard } from "@/lib/share-card";
import { soundManager } from "@/lib/sound";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { HoloCard } from "./HoloCard";

interface SummonAnimationProps {
  cards: PulledCardDTO[];
  conversionSummary?: PullConversionSummary;
  onClose: () => void;
}

const RARITY_RANK: Record<RarityValue, number> = {
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
};

const AURA_CONFIG: Record<
  RarityValue,
  {
    label: string;
    orbGradient: string;
    backdropGlow: string;
    ringColor: string;
  }
> = {
  R: {
    label: "Rare Summon",
    orbGradient: "from-sky-300 via-blue-500 to-indigo-600",
    backdropGlow: "bg-sky-500/25",
    ringColor: "border-sky-400/60",
  },
  SR: {
    label: "Super Rare Summon",
    orbGradient: "from-fuchsia-300 via-purple-500 to-violet-700",
    backdropGlow: "bg-purple-500/30",
    ringColor: "border-purple-400/70",
  },
  SSR: {
    label: "Super Super Rare Summon!",
    orbGradient: "from-yellow-200 via-amber-400 to-orange-600",
    backdropGlow: "bg-amber-500/35",
    ringColor: "border-amber-300/80",
  },
  UR: {
    label: "ULTRA RARE SUMMON!!",
    orbGradient: "from-rose-400 via-amber-300 to-cyan-400",
    backdropGlow:
      "bg-[radial-gradient(circle,_rgba(244,63,94,0.45),rgba(251,191,36,0.3),rgba(56,189,248,0.35),transparent_70%)]",
    ringColor: "border-rose-400",
  },
};

function getHighestRarity(cards: PulledCardDTO[]): RarityValue {
  let highest: RarityValue = "R";
  for (const card of cards) {
    if (RARITY_RANK[card.rarity] > RARITY_RANK[highest]) {
      highest = card.rarity;
    }
  }
  return highest;
}

function toPreviewData(card: PulledCardDTO): CardPreviewData {
  return {
    name: card.name,
    series: card.series,
    rarity: card.rarity,
    imageUrl: card.imageUrl,
    description: card.description,
    isRateUp: card.isRateUp,
    statusBadge: card.isNew ? "NEW" : "DUPLICATE",
    dupeRewardText: card.isDuplicate
      ? `+${card.convertedPoints} poin`
      : undefined,
  };
}

/**
 * Full-screen summon cutscene with rarity-colored aura, touch-first 3D reveal,
 * UR/SSR share button, duplicate conversion summary, and CardPreviewModal.
 */
export function SummonAnimation({
  cards,
  conversionSummary,
  onClose,
}: SummonAnimationProps) {
  const highestRarity = getHighestRarity(cards);
  const aura = AURA_CONFIG[highestRarity];
  const revealOrder = useMemo(
    () => [...cards].sort((a, b) => RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]),
    [cards]
  );

  const [phase, setPhase] = useState<"aura" | "reveal" | "summary">("aura");
  const [revealIndex, setRevealIndex] = useState(0);
  const [flippedIn, setFlippedIn] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);

  useEffect(() => {
    if (phase !== "aura") return;
    const timer = setTimeout(() => {
      setPhase("reveal");
      setFlippedIn(true);
    }, 1350);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "reveal" || !flippedIn) return;
    const card = revealOrder[revealIndex];
    if (card) {
      soundManager.playReveal(card.rarity);
    }
  }, [phase, flippedIn, revealIndex, revealOrder]);

  function handleSkip() {
    setPhase("summary");
  }

  function handleNextCard() {
    setShareFeedback(null);
    if (revealIndex + 1 >= revealOrder.length) {
      setPhase("summary");
      return;
    }
    setFlippedIn(false);
    setTimeout(() => {
      setRevealIndex((prev) => prev + 1);
      setFlippedIn(true);
    }, 120);
  }

  async function handleShareReveal(card: PulledCardDTO) {
    const res = await shareRareCard({
      name: card.name,
      series: card.series,
      rarity: card.rarity,
    });
    if (res === "copied") {
      setShareFeedback("Tersalin!");
      setTimeout(() => setShareFeedback(null), 2000);
    } else if (res === "shared") {
      setShareFeedback("Dibagikan!");
      setTimeout(() => setShareFeedback(null), 2000);
    } else if (res === "failed") {
      setShareFeedback("Salin gagal");
      setTimeout(() => setShareFeedback(null), 2000);
    }
  }

  const currentCard = revealOrder[revealIndex];

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/95 p-4 backdrop-blur-xl">
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${aura.backdropGlow}`}
      />

      {/* Top-right Skip / Close */}
      <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
        {phase !== "summary" && (
          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-full border border-white/20 bg-slate-900/85 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
          >
            <FastForward className="h-3.5 w-3.5" />
            Skip
          </button>
        )}
        {phase === "summary" && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-full border border-white/20 bg-slate-900/85 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
          >
            <X className="h-3.5 w-3.5" />
            Tutup
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {phase === "aura" && (
          <motion.div
            key="aura-stage"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.5 }}
            transition={{ duration: 0.45 }}
            className="relative z-10 flex flex-col items-center text-center"
          >
            <motion.div
              animate={{
                scale: [1, 1.2, 1.05, 1.35],
                rotate: [0, 90, 180, 360],
              }}
              transition={{ duration: 1.3, ease: "easeInOut" }}
              className={`flex h-40 w-40 items-center justify-center rounded-full border-4 bg-gradient-to-br shadow-[0_0_80px_rgba(255,255,255,0.45)] ${aura.orbGradient} ${aura.ringColor}`}
            >
              <Sparkles className="h-16 w-16 text-white drop-shadow-lg" />
            </motion.div>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mt-6 text-lg font-extrabold uppercase tracking-widest text-white"
            >
              {aura.label}
            </motion.p>
          </motion.div>
        )}

        {phase === "reveal" && currentCard && (
          <motion.div
            key={`reveal-${revealIndex}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10 flex flex-col items-center"
          >
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-slate-300">
                Kartu {revealIndex + 1} / {revealOrder.length}
              </span>
              {currentCard.isNew ? (
                <span className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  BARU
                </span>
              ) : (
                <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  DUPLIKAT (+{currentCard.convertedPoints} poin)
                </span>
              )}
            </div>

            <div className="w-[min(78vw,280px)] [perspective:1200px]">
              <motion.div
                initial={{ rotateY: 180, scale: 0.85 }}
                animate={{
                  rotateY: flippedIn ? 0 : 180,
                  scale: flippedIn ? 1 : 0.85,
                }}
                transition={{ duration: 0.55, ease: "easeOut" }}
                style={{ transformStyle: "preserve-3d" }}
              >
                <HoloCard
                  name={currentCard.name}
                  series={currentCard.series}
                  rarity={currentCard.rarity}
                  imageUrl={currentCard.imageUrl}
                  description={currentCard.description}
                  isRateUp={currentCard.isRateUp}
                  variant="reveal"
                  interactive={true}
                  flippable={true}
                  statusBadge={currentCard.isNew ? "NEW" : "DUPLICATE"}
                  dupeRewardText={
                    currentCard.isDuplicate
                      ? `+${currentCard.convertedPoints} poin`
                      : undefined
                  }
                />
              </motion.div>
            </div>

            <p className="mt-3 text-center text-xs text-slate-400">
              Geser kartu untuk tilt 3D · Ketuk kartu untuk melihat detail
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {isShareableRarity(currentCard.rarity) && (
                <button
                  type="button"
                  onClick={() => handleShareReveal(currentCard)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
                >
                  {shareFeedback ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Share2 className="h-4 w-4" />
                  )}
                  {shareFeedback ?? "Bagikan"}
                </button>
              )}

              <button
                type="button"
                onClick={handleNextCard}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-slate-200"
              >
                {revealIndex + 1 >= revealOrder.length
                  ? "Lihat Ringkasan"
                  : "Kartu Berikutnya"}
              </button>
            </div>
          </motion.div>
        )}

        {phase === "summary" && (
          <motion.div
            key="summary-stage"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 flex w-full max-w-5xl flex-col items-center py-8"
          >
            <h2 className="mb-1.5 text-center text-2xl font-extrabold tracking-tight text-white">
              Hasil Summon ({cards.length} Kartu)
            </h2>
            <p className="mb-4 text-center text-xs text-slate-300">
              Ketuk kartu mana saja untuk preview 3D, balik detail, atau bagikan kartu UR/SSR.
            </p>

            {conversionSummary && conversionSummary.duplicateCount > 0 && (
              <div className="mb-5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-center text-xs font-semibold text-amber-200">
                {conversionSummary.duplicateCount} kartu duplikat dikonversi → +
                {conversionSummary.gainedPoints.toLocaleString("id-ID")} poin
                {conversionSummary.gainedPulls > 0
                  ? ` (+${conversionSummary.gainedPulls} Bonus Pull)`
                  : ""}
              </div>
            )}

            <div
              className={`grid w-full gap-3 sm:gap-4 ${
                cards.length === 1
                  ? "max-w-[240px] grid-cols-1"
                  : "grid-cols-2 sm:grid-cols-3 md:grid-cols-5"
              }`}
            >
              {cards.map((card, idx) => (
                <motion.div
                  key={`${card.id}-${idx}`}
                  initial={{ opacity: 0, rotateY: 90, scale: 0.9 }}
                  animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                  transition={{ delay: idx * 0.04, duration: 0.32 }}
                >
                  <HoloCard
                    name={card.name}
                    series={card.series}
                    rarity={card.rarity}
                    imageUrl={card.imageUrl}
                    description={card.description}
                    isRateUp={card.isRateUp}
                    variant="grid"
                    interactive={false}
                    statusBadge={card.isNew ? "NEW" : "DUPLICATE"}
                    dupeRewardText={
                      card.isDuplicate ? `+${card.convertedPoints} poin` : undefined
                    }
                    onSelect={() => setPreviewCard(toPreviewData(card))}
                  />
                </motion.div>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-8 min-h-[44px] rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-8 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              Kembali ke Banner
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}
