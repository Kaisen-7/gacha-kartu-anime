"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookOpen,
  Check,
  Download,
  ExternalLink,
  FastForward,
  Link2,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { PullConversionSummary, PulledCardDTO } from "@/actions/gacha";
import {
  createSharedPullLink,
  revokeSharedPullLink,
} from "@/actions/shared-pull";
import type { RarityValue } from "@/lib/gacha-rates";
import { downloadPullSummaryImage } from "@/lib/pull-image";
import { isShareableRarity, shareRareCard } from "@/lib/share-card";
import { soundManager } from "@/lib/sound";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { HoloCard } from "./HoloCard";

interface SummonAnimationProps {
  cards: PulledCardDTO[];
  conversionSummary?: PullConversionSummary;
  bannerTitle?: string;
  pullBatchId?: string;
  pulledAtIso?: string;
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
    durationMs: number;
    revealDurationSec: number;
    revealGlow: string;
  }
> = {
  R: {
    label: "Rare Summon",
    orbGradient: "from-sky-300 via-blue-500 to-indigo-600",
    backdropGlow: "bg-sky-500/20",
    ringColor: "border-sky-400/60",
    durationMs: 1050,
    revealDurationSec: 0.4,
    revealGlow: "from-sky-400/25 via-blue-500/15 to-transparent",
  },
  SR: {
    label: "Super Rare Summon",
    orbGradient: "from-fuchsia-300 via-purple-500 to-violet-700",
    backdropGlow: "bg-purple-500/30",
    ringColor: "border-purple-400/75",
    durationMs: 1250,
    revealDurationSec: 0.5,
    revealGlow: "from-fuchsia-400/35 via-purple-500/20 to-transparent",
  },
  SSR: {
    label: "Super Super Rare Summon!",
    orbGradient: "from-yellow-200 via-amber-400 to-orange-600",
    backdropGlow:
      "bg-[radial-gradient(circle,_rgba(251,191,36,0.38),rgba(245,158,11,0.18),transparent_70%)]",
    ringColor: "border-amber-300/85",
    durationMs: 1450,
    revealDurationSec: 0.6,
    revealGlow: "from-amber-300/45 via-yellow-500/25 to-transparent",
  },
  UR: {
    label: "ULTRA RARE SUMMON!!",
    orbGradient: "from-rose-400 via-amber-300 to-cyan-400",
    backdropGlow:
      "bg-[radial-gradient(circle,_rgba(244,63,94,0.48),rgba(251,191,36,0.32),rgba(56,189,248,0.38),transparent_72%)]",
    ringColor: "border-rose-300",
    durationMs: 1650,
    revealDurationSec: 0.72,
    revealGlow:
      "from-rose-400/50 via-amber-300/35 to-cyan-400/25",
  },
};

const SSR_PARTICLES = [
  { x: -110, y: -75, delay: 0.05, size: "h-2 w-2", color: "bg-amber-200" },
  { x: 115, y: -65, delay: 0.1, size: "h-2.5 w-2.5", color: "bg-yellow-300" },
  { x: -95, y: 80, delay: 0.12, size: "h-2 w-2", color: "bg-amber-300" },
  { x: 105, y: 85, delay: 0.08, size: "h-2 w-2", color: "bg-orange-200" },
  { x: 0, y: -120, delay: 0.04, size: "h-2.5 w-2.5", color: "bg-yellow-200" },
  { x: 135, y: 10, delay: 0.14, size: "h-2 w-2", color: "bg-amber-200" },
  { x: -135, y: -5, delay: 0.16, size: "h-2 w-2", color: "bg-yellow-300" },
];

const UR_PARTICLES = [
  { x: -135, y: -95, delay: 0.02, size: "h-2.5 w-2.5", color: "bg-rose-300" },
  { x: 135, y: -90, delay: 0.05, size: "h-3 w-3", color: "bg-cyan-300" },
  { x: -145, y: 20, delay: 0.08, size: "h-2 w-2", color: "bg-amber-200" },
  { x: 150, y: 15, delay: 0.06, size: "h-2.5 w-2.5", color: "bg-fuchsia-300" },
  { x: -115, y: 110, delay: 0.1, size: "h-2.5 w-2.5", color: "bg-sky-300" },
  { x: 120, y: 115, delay: 0.09, size: "h-3 w-3", color: "bg-yellow-300" },
  { x: 0, y: -145, delay: 0.03, size: "h-3 w-3", color: "bg-white" },
  { x: 0, y: 140, delay: 0.12, size: "h-2.5 w-2.5", color: "bg-rose-200" },
  { x: -65, y: -125, delay: 0.07, size: "h-2 w-2", color: "bg-amber-300" },
  { x: 75, y: -125, delay: 0.11, size: "h-2 w-2", color: "bg-emerald-200" },
  { x: -75, y: 125, delay: 0.14, size: "h-2 w-2", color: "bg-violet-300" },
  { x: 80, y: 125, delay: 0.13, size: "h-2 w-2", color: "bg-cyan-200" },
];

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
    id: card.id,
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
  bannerTitle,
  pullBatchId,
  pulledAtIso,
  onClose,
}: SummonAnimationProps) {
  const prefersReducedMotion = useReducedMotion();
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
  const [isDownloadingImage, setIsDownloadingImage] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isCreatingShareLink, setIsCreatingShareLink] = useState(false);
  const [isRevokingShareLink, setIsRevokingShareLink] = useState(false);
  const [activeShareLink, setActiveShareLink] = useState<{
    token: string;
    path: string;
    fullUrl: string;
  } | null>(null);
  const [shareLinkFeedback, setShareLinkFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);

  useEffect(() => {
    if (phase !== "aura") return;
    const delayMs = prefersReducedMotion ? 450 : aura.durationMs;
    const timer = setTimeout(() => {
      setPhase("reveal");
      setFlippedIn(true);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [phase, prefersReducedMotion, aura.durationMs]);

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

  async function handleDownloadImage() {
    if (isDownloadingImage) return;
    setIsDownloadingImage(true);
    setDownloadFeedback(null);
    soundManager.playClick();
    try {
      const ok = await downloadPullSummaryImage({
        cards: cards.map((card) => ({
          name: card.name,
          series: card.series,
          rarity: card.rarity,
          imageUrl: card.imageUrl,
          isNew: card.isNew,
          isRateUp: card.isRateUp,
        })),
        bannerTitle,
        pulledAtIso,
      });
      if (ok) {
        setDownloadFeedback({
          type: "success",
          text: "Gambar hasil pull berhasil diunduh!",
        });
      } else {
        soundManager.playError();
        setDownloadFeedback({
          type: "error",
          text: "Gagal membuat gambar hasil pull.",
        });
      }
    } catch {
      soundManager.playError();
      setDownloadFeedback({
        type: "error",
        text: "Gagal membuat gambar hasil pull.",
      });
    } finally {
      setIsDownloadingImage(false);
      window.setTimeout(() => setDownloadFeedback(null), 3200);
    }
  }

  async function handleSharePullLink() {
    if (!pullBatchId || isCreatingShareLink) return;
    setIsCreatingShareLink(true);
    setShareLinkFeedback(null);
    soundManager.playClick();
    try {
      const res = await createSharedPullLink(pullBatchId);
      if (!res.ok) {
        soundManager.playError();
        setShareLinkFeedback({ type: "error", text: res.error });
        return;
      }
      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${res.path}`
          : res.path;
      setActiveShareLink({
        token: res.token,
        path: res.path,
        fullUrl,
      });

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(fullUrl);
          setShareLinkFeedback({
            type: "success",
            text: "Tautan hasil pull dibuat & disalin ke clipboard!",
          });
          return;
        } catch {
          // Fallback message below
        }
      }

      setShareLinkFeedback({
        type: "success",
        text: "Tautan hasil pull siap dibagikan!",
      });
    } catch {
      soundManager.playError();
      setShareLinkFeedback({
        type: "error",
        text: "Gagal membuat tautan hasil pull.",
      });
    } finally {
      setIsCreatingShareLink(false);
    }
  }

  async function handleRevokeShareLink() {
    if (!activeShareLink || isRevokingShareLink) return;
    setIsRevokingShareLink(true);
    setShareLinkFeedback(null);
    soundManager.playClick();
    try {
      const res = await revokeSharedPullLink(activeShareLink.token);
      if (!res.ok) {
        soundManager.playError();
        setShareLinkFeedback({ type: "error", text: res.error });
        return;
      }
      setActiveShareLink(null);
      setShareLinkFeedback({
        type: "success",
        text: "Tautan hasil pull telah dicabut.",
      });
    } catch {
      soundManager.playError();
      setShareLinkFeedback({
        type: "error",
        text: "Gagal mencabut tautan hasil pull.",
      });
    } finally {
      setIsRevokingShareLink(false);
    }
  }

  const currentCard = revealOrder[revealIndex];
  const currentCardAura = currentCard
    ? AURA_CONFIG[currentCard.rarity]
    : aura;
  const activeBackdropGlow =
    phase === "reveal" && currentCard
      ? currentCardAura.backdropGlow
      : aura.backdropGlow;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-start overflow-x-hidden overflow-y-auto bg-slate-950/95 p-4 backdrop-blur-xl">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${activeBackdropGlow}`}
        />
      </div>

      {/* Top-right Lewati / Tutup */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-2">
        {phase !== "summary" && (
          <button
            type="button"
            data-testid="summon-skip-btn"
            onClick={handleSkip}
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-full border border-white/25 bg-slate-900/90 px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:bg-white/15"
          >
            <FastForward className="h-3.5 w-3.5" />
            Lewati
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
            data-testid={`summon-aura-${highestRarity}`}
            initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.3 }}
            transition={{ duration: prefersReducedMotion ? 0.2 : 0.45 }}
            className="relative z-10 my-auto flex w-full max-w-md flex-col items-center overflow-x-clip pb-8 pt-16 text-center"
          >
            <div className="relative flex h-56 w-56 items-center justify-center">
              {/* SR: 1 pulse ring */}
              {!prefersReducedMotion && highestRarity === "SR" && (
                <motion.div
                  initial={{ scale: 0.75, opacity: 0.85 }}
                  animate={{ scale: [0.85, 1.45], opacity: [0.8, 0] }}
                  transition={{ duration: 1.15, ease: "easeOut" }}
                  className="pointer-events-none absolute h-40 w-40 rounded-full border-2 border-purple-400/80"
                />
              )}

              {/* SSR: double gold rings + light sweep + star particles */}
              {!prefersReducedMotion && highestRarity === "SSR" && (
                <>
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0.9 }}
                    animate={{ scale: [0.85, 1.55], opacity: [0.85, 0] }}
                    transition={{ duration: 1.25, ease: "easeOut" }}
                    className="pointer-events-none absolute h-40 w-40 rounded-full border-2 border-amber-300/90"
                  />
                  <motion.div
                    initial={{ scale: 0.7, opacity: 0.85 }}
                    animate={{ scale: [0.75, 1.75], opacity: [0.7, 0] }}
                    transition={{ duration: 1.35, delay: 0.18, ease: "easeOut" }}
                    className="pointer-events-none absolute h-40 w-40 rounded-full border border-yellow-200/75"
                  />
                  <motion.div
                    initial={{ x: -160, opacity: 0 }}
                    animate={{ x: 160, opacity: [0, 0.9, 0] }}
                    transition={{ duration: 0.9, delay: 0.2, ease: "easeInOut" }}
                    className="pointer-events-none absolute h-1.5 w-48 -rotate-12 bg-gradient-to-r from-transparent via-amber-200 to-transparent blur-[1px]"
                  />
                  {SSR_PARTICLES.map((p, idx) => (
                    <motion.span
                      key={`aura-ssr-p-${idx}`}
                      initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
                      animate={{
                        x: p.x * 0.75,
                        y: p.y * 0.75,
                        opacity: [0, 1, 0],
                        scale: [0.2, 1.2, 0.3],
                      }}
                      transition={{ duration: 1.1, delay: p.delay, ease: "easeOut" }}
                      className={`pointer-events-none absolute rounded-full ${p.size} ${p.color} shadow-[0_0_10px_rgba(251,191,36,0.9)]`}
                    />
                  ))}
                </>
              )}

              {/* UR: 2 counter-rotating orbital rings + prismatic sweep + burst particles */}
              {!prefersReducedMotion && highestRarity === "UR" && (
                <>
                  <motion.div
                    animate={{ rotate: 360, scale: [0.95, 1.12, 1] }}
                    transition={{ duration: 1.5, ease: "linear" }}
                    className="pointer-events-none absolute h-52 w-52 rounded-full border-2 border-dashed border-rose-300/80 shadow-[0_0_24px_rgba(244,63,94,0.45)]"
                  />
                  <motion.div
                    animate={{ rotate: -360, scale: [1.05, 0.92, 1.08] }}
                    transition={{ duration: 1.5, ease: "linear" }}
                    className="pointer-events-none absolute h-44 w-44 rounded-full border-2 border-cyan-300/80 shadow-[0_0_24px_rgba(56,189,248,0.45)]"
                  />
                  <motion.div
                    initial={{ x: -180, opacity: 0 }}
                    animate={{ x: 180, opacity: [0, 1, 0] }}
                    transition={{ duration: 0.95, delay: 0.15, ease: "easeInOut" }}
                    className="pointer-events-none absolute h-2 w-56 -rotate-12 bg-gradient-to-r from-rose-300 via-amber-200 to-cyan-300 blur-[1px]"
                  />
                  {UR_PARTICLES.map((p, idx) => (
                    <motion.span
                      key={`aura-ur-p-${idx}`}
                      initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
                      animate={{
                        x: p.x * 0.78,
                        y: p.y * 0.78,
                        opacity: [0, 1, 0],
                        scale: [0.2, 1.35, 0.2],
                      }}
                      transition={{ duration: 1.25, delay: p.delay, ease: "easeOut" }}
                      className={`pointer-events-none absolute rounded-full ${p.size} ${p.color} shadow-[0_0_12px_rgba(255,255,255,0.9)]`}
                    />
                  ))}
                </>
              )}

              <motion.div
                animate={
                  prefersReducedMotion
                    ? { opacity: [0.85, 1] }
                    : highestRarity === "R"
                      ? { scale: [0.95, 1.08, 1] }
                      : highestRarity === "SR"
                        ? { scale: [0.95, 1.18, 1.05], rotate: [0, 45, 0] }
                        : {
                            scale: [1, 1.22, 1.06, 1.32],
                            rotate: [0, 90, 180, 360],
                          }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.3 : aura.durationMs / 1000,
                  ease: "easeInOut",
                }}
                className={`flex h-36 w-36 items-center justify-center rounded-full border-4 bg-gradient-to-br shadow-[0_0_80px_rgba(255,255,255,0.45)] sm:h-40 sm:w-40 ${aura.orbGradient} ${aura.ringColor}`}
              >
                <Sparkles className="h-14 w-14 text-white drop-shadow-lg sm:h-16 sm:w-16" />
              </motion.div>
            </div>

            <motion.p
              initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: prefersReducedMotion ? 0 : 0.2 }}
              className={`mt-4 font-extrabold uppercase tracking-widest ${
                highestRarity === "UR"
                  ? "bg-gradient-to-r from-rose-300 via-amber-200 to-cyan-300 bg-clip-text text-xl text-transparent sm:text-2xl"
                  : highestRarity === "SSR"
                    ? "text-lg text-amber-200 sm:text-xl"
                    : "text-base text-white sm:text-lg"
              }`}
            >
              {aura.label}
            </motion.p>
          </motion.div>
        )}

        {phase === "reveal" && currentCard && (
          <motion.div
            key={`reveal-${revealIndex}`}
            data-testid={`summon-reveal-${currentCard.rarity}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.15 : 0.25 }}
            className="relative z-10 my-auto flex w-full max-w-md flex-col items-center overflow-x-clip pb-8 pt-16"
          >
            {currentCard.rarity === "UR" && (
              <div className="mb-2 rounded-full border border-rose-300/60 bg-gradient-to-r from-rose-500/30 via-amber-400/30 to-cyan-400/30 px-4 py-1 text-[11px] font-black uppercase tracking-widest text-amber-100 shadow-lg">
                ULTRA RARE SUMMON!!
              </div>
            )}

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

            <div className="relative flex w-full items-center justify-center overflow-hidden py-4">
              {/* Rarity-specific reveal backdrop effect layer */}
              <div
                className={`pointer-events-none absolute h-64 w-64 rounded-full bg-gradient-to-tr blur-2xl ${currentCardAura.revealGlow}`}
              />

              {!prefersReducedMotion && currentCard.rarity === "SR" && (
                <motion.div
                  initial={{ scale: 0.7, opacity: 0.85 }}
                  animate={{ scale: 1.45, opacity: 0 }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="pointer-events-none absolute h-56 w-56 rounded-full border-2 border-purple-400/80"
                />
              )}

              {!prefersReducedMotion && currentCard.rarity === "SSR" && (
                <>
                  <motion.div
                    initial={{ scale: 0.75, opacity: 0.9 }}
                    animate={{ scale: 1.55, opacity: 0 }}
                    transition={{ duration: 0.9, ease: "easeOut" }}
                    className="pointer-events-none absolute h-56 w-56 rounded-full border-2 border-amber-300/90"
                  />
                  <motion.div
                    initial={{ scale: 0.65, opacity: 0.8 }}
                    animate={{ scale: 1.75, opacity: 0 }}
                    transition={{ duration: 1.0, delay: 0.12, ease: "easeOut" }}
                    className="pointer-events-none absolute h-56 w-56 rounded-full border border-yellow-200/75"
                  />
                  {SSR_PARTICLES.map((p, idx) => (
                    <motion.span
                      key={`rev-ssr-p-${idx}`}
                      initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
                      animate={{
                        x: p.x,
                        y: p.y,
                        opacity: [0, 1, 0],
                        scale: [0.3, 1.2, 0.2],
                      }}
                      transition={{ duration: 0.85, delay: p.delay, ease: "easeOut" }}
                      className={`pointer-events-none absolute rounded-full ${p.size} ${p.color}`}
                    />
                  ))}
                </>
              )}

              {!prefersReducedMotion && currentCard.rarity === "UR" && (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
                    className="pointer-events-none absolute h-72 w-72 rounded-full border-2 border-dashed border-rose-300/70"
                  />
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                    className="pointer-events-none absolute h-64 w-64 rounded-full border border-cyan-300/70"
                  />
                  {UR_PARTICLES.map((p, idx) => (
                    <motion.span
                      key={`rev-ur-p-${idx}`}
                      initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
                      animate={{
                        x: p.x * 0.78,
                        y: p.y * 0.78,
                        opacity: [0, 1, 0],
                        scale: [0.3, 1.35, 0.2],
                      }}
                      transition={{ duration: 1.05, delay: p.delay, ease: "easeOut" }}
                      className={`pointer-events-none absolute rounded-full ${p.size} ${p.color}`}
                    />
                  ))}
                </>
              )}

              <div className="relative z-10 w-[min(78vw,280px)] [perspective:1200px]">
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          rotateY: 180,
                          scale:
                            currentCard.rarity === "UR"
                              ? 0.72
                              : currentCard.rarity === "SSR"
                                ? 0.78
                                : 0.86,
                        }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: flippedIn ? 1 : 0 }
                      : {
                          rotateY: flippedIn ? 0 : 180,
                          scale: flippedIn
                            ? currentCard.rarity === "UR"
                              ? [0.72, 1.06, 1]
                              : currentCard.rarity === "SSR" ||
                                  currentCard.rarity === "SR"
                                ? [0.8, 1.03, 1]
                                : 1
                            : 0.85,
                        }
                  }
                  transition={{
                    duration: prefersReducedMotion
                      ? 0.2
                      : currentCardAura.revealDurationSec,
                    ease: "easeOut",
                  }}
                  style={
                    prefersReducedMotion
                      ? undefined
                      : { transformStyle: "preserve-3d" }
                  }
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

              <Link
                href={`/cards/${currentCard.id}`}
                onClick={() => {
                  soundManager.playClick();
                  onClose();
                }}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                <BookOpen className="h-4 w-4 text-amber-300" />
                Detail
              </Link>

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
            className="relative z-10 my-auto flex w-full max-w-5xl flex-col items-center pb-8 pt-16"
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
                  : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
              }`}
            >
              {cards.map((card, idx) => (
                <motion.div
                  key={`${card.id}-${idx}`}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, rotateY: 90, scale: 0.9 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, rotateY: 0, scale: 1 }
                  }
                  transition={{
                    delay: prefersReducedMotion ? 0 : idx * 0.04,
                    duration: prefersReducedMotion ? 0.15 : 0.32,
                  }}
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

            <div className="mt-7 flex w-full flex-col items-stretch justify-center gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                data-testid="download-pull-image-btn"
                disabled={isDownloadingImage}
                onClick={handleDownloadImage}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-slate-900/90 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:bg-white/15 disabled:opacity-60 sm:w-auto"
              >
                <Download className="h-4 w-4 text-sky-300" />
                {isDownloadingImage ? "Menyiapkan..." : "Unduh Gambar"}
              </button>

              {pullBatchId && (
                <button
                  type="button"
                  data-testid="share-pull-link-btn"
                  disabled={isCreatingShareLink}
                  onClick={handleSharePullLink}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-5 py-2.5 text-sm font-bold text-indigo-100 shadow-lg transition hover:bg-indigo-500/30 disabled:opacity-60 sm:w-auto"
                >
                  <Link2 className="h-4 w-4 text-indigo-300" />
                  {isCreatingShareLink ? "Membuat Tautan..." : "Bagikan Tautan"}
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] w-full rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-8 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 sm:w-auto"
              >
                Kembali ke Banner
              </button>
            </div>

            {activeShareLink && (
              <div
                data-testid="active-share-link-box"
                className="mt-4 flex w-full max-w-xl flex-col gap-2.5 rounded-2xl border border-indigo-400/35 bg-slate-900/90 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-indigo-200">
                    Tautan Publik Aktif (read-only):
                  </p>
                  <p
                    data-testid="active-share-link-url"
                    className="mt-0.5 truncate font-mono text-[11px] text-slate-300"
                  >
                    {activeShareLink.fullUrl}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={activeShareLink.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="open-share-link-btn"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 font-bold text-white transition hover:bg-white/20 sm:min-h-[38px] sm:flex-initial"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka
                  </Link>
                  <button
                    type="button"
                    data-testid="revoke-share-link-btn"
                    disabled={isRevokingShareLink}
                    onClick={handleRevokeShareLink}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60 sm:min-h-[38px] sm:flex-initial"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isRevokingShareLink ? "Mencabut..." : "Cabut"}
                  </button>
                </div>
              </div>
            )}

            {shareLinkFeedback && (
              <p
                role="status"
                className={`mt-2.5 text-center text-xs font-semibold ${
                  shareLinkFeedback.type === "success"
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                {shareLinkFeedback.text}
              </p>
            )}

            {downloadFeedback && (
              <p
                role="status"
                className={`mt-2.5 text-center text-xs font-semibold ${
                  downloadFeedback.type === "success"
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                {downloadFeedback.text}
              </p>
            )}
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
