"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FastForward, Sparkles, X } from "lucide-react";
import type { PulledCardDTO } from "@/actions/gacha";
import type { RarityValue } from "@/lib/gacha-rates";
import { HoloCard } from "./HoloCard";

interface SummonAnimationProps {
  cards: PulledCardDTO[];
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

/**
 * Full-screen summon cutscene with rarity-colored aura, 3D card flips, and Skip control.
 */
export function SummonAnimation({ cards, onClose }: SummonAnimationProps) {
  const highestRarity = getHighestRarity(cards);
  const aura = AURA_CONFIG[highestRarity];

  const [phase, setPhase] = useState<"aura" | "reveal" | "summary">("aura");
  const [revealIndex, setRevealIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (phase !== "aura") return;
    const timer = setTimeout(() => {
      setPhase("reveal");
      setFlipped(true);
    }, 1350);
    return () => clearTimeout(timer);
  }, [phase]);

  function handleSkip() {
    setPhase("summary");
  }

  function handleNextCard() {
    if (revealIndex + 1 >= cards.length) {
      setPhase("summary");
      return;
    }
    setFlipped(false);
    setTimeout(() => {
      setRevealIndex((prev) => prev + 1);
      setFlipped(true);
    }, 120);
  }

  const currentCard = cards[revealIndex];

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
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
          >
            <FastForward className="h-3.5 w-3.5" />
            Skip
          </button>
        )}
        {phase === "summary" && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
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
              className="mt-6 text-lg font-extrabold tracking-widest text-white uppercase"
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
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-300">
              Kartu {revealIndex + 1} / {cards.length}
            </p>

            <div className="w-60 [perspective:1200px] sm:w-64">
              <motion.div
                initial={{ rotateY: 180, scale: 0.85 }}
                animate={{
                  rotateY: flipped ? 0 : 180,
                  scale: flipped ? 1 : 0.85,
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
                />
              </motion.div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={handleNextCard}
                className="rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-slate-200"
              >
                {revealIndex + 1 >= cards.length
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
            <h2 className="mb-2 text-2xl font-extrabold tracking-tight text-white">
              Hasil Summon ({cards.length} Kartu)
            </h2>
            <p className="mb-6 text-xs text-slate-300">
              Arahkan kursor pada kartu SSR atau UR untuk efek holografik 3D.
            </p>

            <div
              className={`grid w-full gap-4 ${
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
                  transition={{ delay: idx * 0.05, duration: 0.35 }}
                >
                  <HoloCard
                    name={card.name}
                    series={card.series}
                    rarity={card.rarity}
                    imageUrl={card.imageUrl}
                    description={card.description}
                    isRateUp={card.isRateUp}
                  />
                </motion.div>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-8 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-8 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              Kembali ke Banner
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
