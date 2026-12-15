"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  SummonAuraEffects,
  SummonRarityBanner,
  SummonRevealEffects,
} from "./SummonEffects";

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
    revealDurationSec: 0.38,
    revealGlow: "from-sky-400/25 via-blue-500/15 to-transparent",
  },
  SR: {
    label: "Super Rare Summon",
    orbGradient: "from-fuchsia-300 via-purple-500 to-violet-700",
    backdropGlow: "bg-purple-500/30",
    ringColor: "border-purple-400/75",
    durationMs: 1250,
    revealDurationSec: 0.48,
    revealGlow: "from-fuchsia-400/35 via-purple-500/20 to-transparent",
  },
  SSR: {
    label: "Super Super Rare Summon!",
    orbGradient: "from-yellow-200 via-amber-400 to-orange-600",
    backdropGlow:
      "bg-[radial-gradient(circle,_rgba(251,191,36,0.38),rgba(245,158,11,0.18),transparent_70%)]",
    ringColor: "border-amber-300/85",
    durationMs: 1750,
    revealDurationSec: 0.62,
    revealGlow: "from-amber-300/45 via-yellow-500/25 to-transparent",
  },
  UR: {
    label: "ULTRA RARE SUMMON!!",
    orbGradient: "from-rose-400 via-amber-300 to-cyan-400",
    backdropGlow:
      "bg-[radial-gradient(circle,_rgba(244,63,94,0.48),rgba(251,191,36,0.32),rgba(56,189,248,0.38),transparent_72%)]",
    ringColor: "border-rose-300",
    durationMs: 2100,
    revealDurationSec: 0.76,
    revealGlow:
      "from-rose-400/50 via-amber-300/35 to-cyan-400/25",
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

  const [phase, setPhase] = useState<"pack" | "aura" | "reveal" | "summary">("pack");
  const [packTorn, setPackTorn] = useState(false);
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
  const nextCardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rareCounts = useMemo(() => {
    let ur = 0;
    let ssr = 0;
    for (const card of cards) {
      if (card.rarity === "UR") ur += 1;
      else if (card.rarity === "SSR") ssr += 1;
    }
    return { ur, ssr };
  }, [cards]);

  useEffect(() => {
    return () => {
      if (nextCardTimerRef.current !== null) {
        clearTimeout(nextCardTimerRef.current);
        nextCardTimerRef.current = null;
      }
    };
  }, []);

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

  function clearNextCardTimer() {
    if (nextCardTimerRef.current !== null) {
      clearTimeout(nextCardTimerRef.current);
      nextCardTimerRef.current = null;
    }
  }

  function handleSkip() {
    clearNextCardTimer();
    setFlippedIn(false);
    setPhase("summary");
  }

  function handleNextCard() {
    clearNextCardTimer();
    setShareFeedback(null);
    if (revealIndex + 1 >= revealOrder.length) {
      setPhase("summary");
      return;
    }
    setFlippedIn(false);
    nextCardTimerRef.current = setTimeout(() => {
      nextCardTimerRef.current = null;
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
        {phase === "pack" && (
          <motion.div
            key="pack-stage"
            data-testid="summon-pack"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.15 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 my-auto flex w-full max-w-md flex-col items-center pb-8 pt-16 text-center"
          >
            <p className="mb-1 text-xs font-bold uppercase tracking-widest text-slate-300">
              {bannerTitle ?? "Gacha Kartu Anime"}
            </p>
            <h2 className="mb-6 text-xl font-extrabold text-white">
              {packTorn ? "Membuka pack..." : "Ketuk pack untuk membuka"}
            </h2>
            <button
              type="button"
              data-testid="summon-pack-open-btn"
              aria-label="Buka pack kartu"
              disabled={packTorn}
              onClick={() => {
                soundManager.playClick();
                setPackTorn(true);
                setTimeout(
                  () => setPhase("aura"),
                  prefersReducedMotion ? 250 : 1150
                );
              }}
              className="relative h-[340px] w-[min(68vw,240px)] [perspective:1000px]"
            >
              {/* Kartu tertutup yang meluncur keluar saat pack disobek */}
              {revealOrder.slice(0, 5).map((c, i) => (
                <motion.div
                  key={c.id + i}
                  initial={{ y: 30, rotate: 0, opacity: 0 }}
                  animate={
                    packTorn
                      ? {
                          y: -90 - Math.abs(i - 2) * -14,
                          x: (i - 2) * 44,
                          rotate: (i - 2) * 14,
                          opacity: 1,
                        }
                      : { y: 30, x: 0, rotate: 0, opacity: 0 }
                  }
                  transition={{ delay: 0.35 + i * 0.07, type: "spring", stiffness: 160, damping: 16 }}
                  className={`absolute left-1/2 top-6 h-40 w-28 -translate-x-1/2 rounded-xl border-2 bg-gradient-to-br shadow-2xl ${AURA_CONFIG[c.rarity].orbGradient} ${AURA_CONFIG[c.rarity].ringColor}`}
                >
                  <span className="flex h-full items-center justify-center text-3xl font-extrabold text-white/90">?</span>
                </motion.div>
              ))}
              {/* Badan pack: dua belahan menyobek ke samping */}
              <motion.div
                animate={packTorn ? { x: -70, rotate: -14, opacity: 0 } : { x: 0, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-y-0 left-0 w-1/2 overflow-hidden rounded-l-2xl border-y-2 border-l-2 border-amber-300/60 bg-gradient-to-br from-indigo-600 via-slate-900 to-rose-600"
              >
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-left text-lg font-extrabold leading-tight text-white">
                  GACHA
                  <br />
                  KARTU
                </span>
              </motion.div>
              <motion.div
                animate={packTorn ? { x: 70, rotate: 14, opacity: 0 } : { x: 0, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-y-0 right-0 w-1/2 overflow-hidden rounded-r-2xl border-y-2 border-r-2 border-amber-300/60 bg-gradient-to-bl from-rose-600 via-slate-900 to-indigo-600"
              >
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-right text-lg font-extrabold leading-tight text-white">
                  ANIME
                  <br />
                  {cards.length} KARTU
                </span>
              </motion.div>
              {/* Kilau foil menyapu pack */}
              {!packTorn && !prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  animate={{ x: ["-120%", "240%"] }}
                  transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.2, ease: "easeInOut" }}
                  className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                />
              )}
              {/* Ledakan cahaya saat disobek */}
              {packTorn && (
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0.9, scale: 0.4 }}
                  animate={{ opacity: 0, scale: 2.4 }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className={`pointer-events-none absolute left-1/2 top-1/3 h-48 w-48 -translate-x-1/2 rounded-full bg-gradient-to-br blur-2xl ${aura.orbGradient}`}
                />
              )}
            </button>
            <p className="mt-6 text-xs text-slate-400">
              {cards.length} kartu di dalam pack · warna kartu tertutup memberi petunjuk rarity
            </p>
          </motion.div>
        )}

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
              <SummonAuraEffects
                rarity={highestRarity}
                reducedMotion={Boolean(prefersReducedMotion)}
              />

              <motion.div
                animate={
                  prefersReducedMotion
                    ? { opacity: [0.85, 1] }
                    : highestRarity === "R"
                      ? { scale: [0.95, 1.08, 1] }
                      : highestRarity === "SR"
                        ? { scale: [0.95, 1.18, 1.05], rotate: [0, 45, 0] }
                        : {
                            scale: [0.96, 1.14, 0.98, 1.3],
                            rotate: [0, 90, 180, 360],
                          }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.3 : aura.durationMs / 1000,
                  ease: "easeInOut",
                }}
                className={`relative z-10 flex h-36 w-36 items-center justify-center rounded-full border-4 bg-gradient-to-br shadow-[0_0_80px_rgba(255,255,255,0.45)] sm:h-40 sm:w-40 ${aura.orbGradient} ${aura.ringColor}`}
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
            <SummonRarityBanner
              rarity={currentCard.rarity}
              reducedMotion={Boolean(prefersReducedMotion)}
            />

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

            <motion.div
              animate={
                !prefersReducedMotion && currentCard.rarity === "UR" && flippedIn
                  ? {
                      x: [0, -4, 4, -3, 2, 0],
                      y: [0, 3, -3, 2, -1, 0],
                    }
                  : { x: 0, y: 0 }
              }
              transition={{ duration: 0.26, ease: "easeOut" }}
              className="relative flex w-full items-center justify-center overflow-visible py-6"
            >
              <SummonRevealEffects
                rarity={currentCard.rarity}
                reducedMotion={Boolean(prefersReducedMotion)}
              />

              <div className="relative z-10 w-[min(78vw,280px)] [perspective:1200px]">
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          rotateY: 180,
                          scale:
                            currentCard.rarity === "UR"
                              ? 0.68
                              : currentCard.rarity === "SSR"
                                ? 0.76
                                : currentCard.rarity === "SR"
                                  ? 0.84
                                  : 0.92,
                        }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: flippedIn ? 1 : 0 }
                      : {
                          rotateY: flippedIn ? 0 : 180,
                          scale: flippedIn
                            ? currentCard.rarity === "UR"
                              ? [0.68, 1.08, 1]
                              : currentCard.rarity === "SSR"
                                ? [0.76, 1.05, 1]
                                : currentCard.rarity === "SR"
                                  ? [0.84, 1.03, 1]
                                  : [0.92, 1]
                            : 0.85,
                        }
                  }
                  transition={{
                    duration: prefersReducedMotion
                      ? 0.2
                      : currentCardAura.revealDurationSec,
                    ease: [0.16, 1, 0.3, 1],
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
            </motion.div>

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

            {(rareCounts.ur > 0 || rareCounts.ssr > 0) && (
              <div
                className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-4 py-1 text-xs font-extrabold tracking-wide shadow-lg ${
                  rareCounts.ur > 0
                    ? "border-rose-300/60 bg-gradient-to-r from-rose-500/30 via-amber-400/25 to-cyan-400/30 text-amber-100"
                    : "border-amber-300/60 bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-orange-500/25 text-amber-100"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                <span>
                  Selamat! Mendapat{" "}
                  {[
                    rareCounts.ur > 0 ? `${rareCounts.ur} UR` : null,
                    rareCounts.ssr > 0 ? `${rareCounts.ssr} SSR` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            )}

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
              {cards.map((card, idx) => {
                const isHighRarity = card.rarity === "UR" || card.rarity === "SSR";
                return (
                  <motion.div
                    key={`${card.id}-${idx}`}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, rotateY: 90, scale: isHighRarity ? 0.88 : 0.9 }
                    }
                    animate={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : {
                            opacity: 1,
                            rotateY: 0,
                            scale: isHighRarity ? [0.88, 1.04, 1] : 1,
                          }
                    }
                    transition={{
                      delay: prefersReducedMotion ? 0 : idx * 0.04,
                      duration: prefersReducedMotion
                        ? 0.15
                        : isHighRarity
                          ? 0.42
                          : 0.32,
                    }}
                    className="relative"
                  >
                    {isHighRarity && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute -inset-1 -z-10 rounded-2xl blur-md ${
                          card.rarity === "UR"
                            ? "bg-gradient-to-tr from-rose-500/40 via-amber-300/30 to-cyan-400/40"
                            : "bg-gradient-to-tr from-amber-400/35 via-yellow-300/25 to-orange-400/30"
                        }`}
                      />
                    )}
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
                );
              })}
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
