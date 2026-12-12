"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { RotateCw, Sparkles, Star } from "lucide-react";
import type { RarityValue } from "@/lib/gacha-rates";
import { soundManager } from "@/lib/sound";

export type HoloCardVariant = "grid" | "reveal" | "preview";

export interface HoloCardProps {
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description?: string | null;
  quantity?: number;
  isRateUp?: boolean;
  className?: string;
  variant?: HoloCardVariant;
  interactive?: boolean;
  flippable?: boolean;
  isFlipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  onSelect?: () => void;
  statusBadge?: "NEW" | "DUPLICATE";
  dupeRewardText?: string;
}

const RARITY_STYLES: Record<
  RarityValue,
  {
    frameThickness: string;
    innerRadius: string;
    frameBg: string;
    innerRim: string;
    innerSecondaryRim: string | null;
    badge: string;
    seriesPill: string;
    glow: string;
    revealGlow: string;
    auraRing: string | null;
    stars: number;
    label: string;
    backBg: string;
  }
> = {
  R: {
    frameThickness: "p-[2px]",
    innerRadius: "rounded-[14px]",
    frameBg: "holo-frame-r",
    innerRim: "border-sky-200/25",
    innerSecondaryRim: null,
    badge:
      "border border-sky-300/40 bg-gradient-to-r from-sky-500 to-blue-600 text-white",
    seriesPill: "border-sky-400/25 bg-sky-500/15 text-sky-200",
    glow: "shadow-md shadow-sky-950/60",
    revealGlow: "shadow-xl shadow-sky-500/25",
    auraRing: null,
    stars: 2,
    label: "R",
    backBg: "from-slate-900 via-slate-900 to-sky-950/75",
  },
  SR: {
    frameThickness: "p-[2px]",
    innerRadius: "rounded-[14px]",
    frameBg: "holo-frame-sr",
    innerRim: "border-fuchsia-300/35",
    innerSecondaryRim: "border-purple-200/15",
    badge:
      "border border-fuchsia-300/45 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white",
    seriesPill: "border-purple-400/30 bg-purple-500/15 text-purple-200",
    glow: "shadow-lg shadow-purple-950/65",
    revealGlow:
      "shadow-[0_0_24px_rgba(192,132,252,0.32),0_12px_28px_rgba(88,28,135,0.55)]",
    auraRing: null,
    stars: 3,
    label: "SR",
    backBg: "from-slate-900 via-purple-950/45 to-slate-950",
  },
  SSR: {
    frameThickness: "p-[3px]",
    innerRadius: "rounded-[13px]",
    frameBg: "holo-gold-border",
    innerRim: "border-amber-200/55",
    innerSecondaryRim: "border-amber-100/25",
    badge:
      "border border-amber-200/60 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 text-slate-950",
    seriesPill: "border-amber-400/35 bg-amber-500/15 text-amber-200",
    glow: "shadow-lg shadow-amber-500/25",
    revealGlow:
      "shadow-[0_0_28px_rgba(251,191,36,0.42),0_16px_38px_rgba(180,83,9,0.5)]",
    auraRing: "ring-2 ring-amber-300/50",
    stars: 4,
    label: "SSR",
    backBg: "from-slate-900 via-amber-950/40 to-slate-950",
  },
  UR: {
    frameThickness: "p-[3px]",
    innerRadius: "rounded-[13px]",
    frameBg: "holo-prismatic-border",
    innerRim: "border-white/55",
    innerSecondaryRim: "border-cyan-200/30",
    badge:
      "border border-white/60 bg-gradient-to-r from-rose-500 via-amber-300 to-cyan-400 text-slate-950",
    seriesPill: "border-rose-400/40 bg-rose-500/20 text-rose-100",
    glow: "shadow-lg shadow-rose-500/30",
    revealGlow:
      "shadow-[0_0_34px_rgba(244,114,182,0.45),0_0_52px_rgba(56,189,248,0.28),0_18px_42px_rgba(15,23,42,0.75)]",
    auraRing: "ring-2 ring-rose-300/55",
    stars: 5,
    label: "UR",
    backBg: "from-slate-950 via-rose-950/45 to-indigo-950/70",
  },
};

function RarityCornerOrnaments({
  rarity,
  compact,
}: {
  rarity: RarityValue;
  compact: boolean;
}) {
  if (rarity === "R") return null;

  if (rarity === "SR") {
    return (
      <>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 top-1.5 h-2.5 w-2.5 rounded-tl-[5px] border-l-2 border-t-2 border-fuchsia-300/65"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-tr-[5px] border-r-2 border-t-2 border-fuchsia-300/65"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 rounded-bl-[5px] border-b-2 border-l-2 border-purple-300/60"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-br-[5px] border-b-2 border-r-2 border-purple-300/60"
        />
      </>
    );
  }

  if (rarity === "SSR") {
    const cornerSize = compact ? "h-3 w-3" : "h-3.5 w-3.5";
    return (
      <>
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-1.5 top-1.5 ${cornerSize} rounded-tl-[5px] border-l-2 border-t-2 border-amber-200/85`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute right-1.5 top-1.5 ${cornerSize} rounded-tr-[5px] border-r-2 border-t-2 border-amber-200/85`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 left-1.5 ${cornerSize} rounded-bl-[5px] border-b-2 border-l-2 border-amber-300/80`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 right-1.5 ${cornerSize} rounded-br-[5px] border-b-2 border-r-2 border-amber-300/80`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[5px] top-[5px] h-1.5 w-1.5 rotate-45 bg-amber-100/90"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-[5px] top-[5px] h-1.5 w-1.5 rotate-45 bg-amber-100/90"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[5px] left-[5px] h-1.5 w-1.5 rotate-45 bg-amber-200/85"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[5px] right-[5px] h-1.5 w-1.5 rotate-45 bg-amber-200/85"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1 h-[2px] w-12 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-amber-200/85 to-transparent"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1/2 h-[2px] w-12 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-amber-300/75 to-transparent"
        />
      </>
    );
  }

  // UR: Prismatic pearl corners + corner gems + crown crest
  const cornerSize = compact ? "h-3.5 w-3.5" : "h-4 w-4";
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1.5 top-1.5 ${cornerSize} rounded-tl-[6px] border-l-2 border-t-2 border-rose-200/90`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-1.5 top-1.5 ${cornerSize} rounded-tr-[6px] border-r-2 border-t-2 border-cyan-200/90`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 left-1.5 ${cornerSize} rounded-bl-[6px] border-b-2 border-l-2 border-amber-200/90`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 right-1.5 ${cornerSize} rounded-br-[6px] border-b-2 border-r-2 border-fuchsia-200/90`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-[4px] top-[4px] h-2 w-2 rotate-45 border border-white/80 bg-gradient-to-br from-white via-rose-200 to-cyan-200"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[4px] top-[4px] h-2 w-2 rotate-45 border border-white/80 bg-gradient-to-br from-white via-cyan-200 to-violet-200"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[4px] left-[4px] h-2 w-2 rotate-45 border border-white/80 bg-gradient-to-br from-white via-amber-200 to-rose-200"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[4px] right-[4px] h-2 w-2 rotate-45 border border-white/80 bg-gradient-to-br from-white via-fuchsia-200 to-cyan-200"
      />
      {/* Top Crown Crest */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0.5 flex -translate-x-1/2 items-center gap-1"
      >
        <span className="h-[2px] w-5 rounded-full bg-gradient-to-r from-transparent to-rose-200/90" />
        <span className="h-2 w-2 rotate-45 border border-white/90 bg-gradient-to-br from-white via-amber-200 to-cyan-300 shadow-sm" />
        <span className="h-[2px] w-5 rounded-full bg-gradient-to-l from-transparent to-cyan-200/90" />
      </div>
      {/* Bottom Prismatic Line */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1/2 h-[2px] w-14 -translate-x-1/2 rounded-full bg-gradient-to-r from-transparent via-white/85 to-transparent"
      />
    </>
  );
}

const TAP_DISTANCE_PX = 8;
const TAP_DURATION_MS = 300;

const UR_MICRO_SPARKLES: ReadonlyArray<{
  top: string;
  left: string;
  size: number;
  delay: string;
  duration: string;
  tint: string;
}> = [
  { top: "14%", left: "16%", size: 9, delay: "0s", duration: "2.8s", tint: "bg-white" },
  { top: "22%", left: "82%", size: 11, delay: "0.7s", duration: "3.2s", tint: "bg-cyan-200" },
  { top: "38%", left: "11%", size: 8, delay: "1.3s", duration: "2.6s", tint: "bg-rose-200" },
  { top: "46%", left: "88%", size: 10, delay: "0.4s", duration: "3.5s", tint: "bg-amber-200" },
  { top: "62%", left: "18%", size: 9, delay: "1.9s", duration: "3.0s", tint: "bg-fuchsia-200" },
  { top: "68%", left: "79%", size: 8, delay: "1.1s", duration: "2.9s", tint: "bg-white" },
  { top: "30%", left: "68%", size: 7, delay: "2.2s", duration: "3.3s", tint: "bg-amber-100" },
];

/**
 * Touch-first 2-sided anime gacha card with rarity-tiered frames, 3D drag tilt,
 * tap-to-flip, and lightweight mobile-friendly grid rendering.
 */
export function HoloCard({
  name,
  series,
  rarity,
  imageUrl,
  description,
  quantity,
  isRateUp,
  className = "",
  variant = "grid",
  interactive,
  flippable = false,
  isFlipped: controlledFlipped,
  onFlipChange,
  onSelect,
  statusBadge,
  dupeRewardText,
}: HoloCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const isInteractive =
    interactive ?? (variant === "reveal" || variant === "preview");
  const isHoloEnabled = rarity === "SSR" || rarity === "UR";
  const showTilt = isInteractive && !prefersReducedMotion;

  const [internalFlipped, setInternalFlipped] = useState(false);
  const isFlipped = controlledFlipped ?? internalFlipped;

  const cardRef = useRef<HTMLDivElement>(null);
  const pointerDownRef = useRef<{
    x: number;
    y: number;
    time: number;
    pointerId: number;
    pointerType: string;
  } | null>(null);
  const [isActivePointer, setIsActivePointer] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const rotateX = useSpring(rawRotateX, {
    stiffness: 290,
    damping: 22,
    mass: 0.85,
  });
  const rotateY = useSpring(rawRotateY, {
    stiffness: 290,
    damping: 22,
    mass: 0.85,
  });

  // Multi-layer parallax offsets for UR non-grid (reveal / preview)
  // Artwork shifts opposite to tilt (±6px); foil & particles shift with tilt (±10px)
  const urArtParallaxX = useTransform(rotateY, [-20, 20], [6, -6]);
  const urArtParallaxY = useTransform(rotateX, [-20, 20], [-6, 6]);
  const urFoilParallaxX = useTransform(rotateY, [-20, 20], [-10, 10]);
  const urFoilParallaxY = useTransform(rotateX, [-20, 20], [10, -10]);

  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, ${
    rarity === "UR"
      ? "rgba(255,255,255,0.48) 0%, rgba(244,114,182,0.24) 26%, rgba(56,189,248,0.2) 50%, transparent 74%"
      : rarity === "SSR"
        ? "rgba(255,252,235,0.48) 0%, rgba(251,191,36,0.24) 30%, rgba(245,158,11,0.14) 54%, transparent 74%"
        : "rgba(255,255,255,0.34) 0%, rgba(216,180,254,0.18) 34%, transparent 70%"
  })`;

  const reactiveFoilBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, ${
    rarity === "UR"
      ? "rgba(251,113,133,0.34) 0%, rgba(253,224,71,0.26) 22%, rgba(56,189,248,0.28) 46%, rgba(192,132,252,0.24) 68%, transparent 86%"
      : rarity === "SSR"
        ? "rgba(254,243,199,0.36) 0%, rgba(251,191,36,0.24) 30%, rgba(245,158,11,0.16) 58%, transparent 82%"
        : "rgba(240,171,252,0.22) 0%, rgba(192,132,252,0.12) 38%, transparent 72%"
  })`;

  const edgeSpecularBackground = useMotionTemplate`radial-gradient(120% 90% at ${glareX}% ${glareY}%, ${
    rarity === "UR"
      ? "rgba(255,255,255,0.42) 0%, rgba(56,189,248,0.18) 32%, transparent 62%"
      : rarity === "SSR"
        ? "rgba(254,243,199,0.42) 0%, rgba(251,191,36,0.16) 32%, transparent 62%"
        : "rgba(255,255,255,0.28) 0%, rgba(216,180,254,0.12) 30%, transparent 58%"
  })`;

  function toggleFlip() {
    soundManager.playFlip();
    const next = !isFlipped;
    if (controlledFlipped === undefined) {
      setInternalFlipped(next);
    }
    onFlipChange?.(next);
  }

  function resetTilt() {
    setIsActivePointer(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
    glareX.set(50);
    glareY.set(50);
  }

  function updateTiltFromPointer(
    clientX: number,
    clientY: number,
    pointerType: string
  ) {
    if (!showTilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const maxDeg = pointerType === "touch" ? 16 : 20;

    rawRotateY.set((relX - 0.5) * 2 * maxDeg);
    rawRotateX.set((0.5 - relY) * 2 * maxDeg);
    glareX.set(relX * 100);
    glareY.set(relY * 100);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!isInteractive) return;
    pointerDownRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: Date.now(),
      pointerId: event.pointerId,
      pointerType: event.pointerType,
    };
    setIsActivePointer(true);

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }

    updateTiltFromPointer(event.clientX, event.clientY, event.pointerType);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!isInteractive) return;
    const isPressed = pointerDownRef.current !== null;
    if (event.pointerType === "touch" && !isPressed) return;
    if (event.pointerType === "mouse") {
      setIsActivePointer(true);
    }
    updateTiltFromPointer(event.clientX, event.clientY, event.pointerType);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (!isInteractive) return;
    const start = pointerDownRef.current;
    pointerDownRef.current = null;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (event.pointerType === "touch" || event.pointerType === "pen") {
      resetTilt();
    }

    if (!start) return;
    const distance = Math.hypot(
      event.clientX - start.x,
      event.clientY - start.y
    );
    const elapsed = Date.now() - start.time;

    if (distance < TAP_DISTANCE_PX && elapsed < TAP_DURATION_MS) {
      if (flippable) {
        toggleFlip();
      } else {
        onSelect?.();
      }
    }
  }

  function handlePointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    pointerDownRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }
    resetTilt();
  }

  function handlePointerLeave(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse") {
      pointerDownRef.current = null;
      resetTilt();
    }
  }

  function handleGridClick() {
    if (isInteractive) return;
    if (flippable) {
      toggleFlip();
    } else {
      onSelect?.();
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (!flippable && !onSelect) return;
    event.preventDefault();
    if (flippable) {
      toggleFlip();
    } else {
      onSelect?.();
    }
  }

  const style = RARITY_STYLES[rarity];
  const isGrid = variant === "grid";
  const shouldAnimateFrame = !isGrid && !prefersReducedMotion;
  const isUrAnimatedDepth = rarity === "UR" && !isGrid && !prefersReducedMotion;
  const isUrParallaxTilt = isUrAnimatedDepth && showTilt;
  const isSrSatinEnabled = rarity === "SR" && !isGrid;
  const shouldIdleFloat =
    !isGrid &&
    isHoloEnabled &&
    !isActivePointer &&
    !isFlipped &&
    !prefersReducedMotion;
  const isActionable = Boolean(flippable || onSelect);
  const showFrontDescription = !isGrid && Boolean(description) && !flippable;

  const sizesAttr = isGrid
    ? "(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 220px"
    : "(max-width: 640px) 84vw, 340px";

  const frameOuterClasses = `${style.frameBg} ${
    shouldAnimateFrame ? "holo-animate" : ""
  } ${style.frameThickness} ${isGrid ? style.glow : style.revealGlow}`;

  const frameContent = (
    <motion.div
      animate={{ rotateY: flippable && isFlipped ? 180 : 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.01 }
          : { type: "spring", stiffness: 260, damping: 23 }
      }
      className="preserve-3d relative aspect-[2/3] w-full"
    >
      {/* Subtle Non-Grid Aura Pulse Ring for SSR / UR */}
      {!isGrid && style.auraRing && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-2xl ${style.auraRing} ${
            shouldAnimateFrame ? "holo-aura-pulse" : "opacity-75"
          }`}
        />
      )}

      {/* FRONT FACE */}
      <div
        className={`backface-hidden relative flex h-full w-full flex-col overflow-hidden rounded-2xl ${frameOuterClasses}`}
      >
        {/* Artwork Container */}
        <div
          className={`relative h-full w-full overflow-hidden bg-slate-900 ${style.innerRadius}`}
        >
          {isUrParallaxTilt ? (
            <motion.div
              style={{
                x: urArtParallaxX,
                y: urArtParallaxY,
                scale: 1.06,
              }}
              className="absolute inset-0 will-change-transform"
            >
              <Image
                src={imageUrl}
                alt={`${name} — ${series}`}
                fill
                sizes={sizesAttr}
                loading="eager"
                fetchPriority="high"
                draggable={false}
                className="object-cover object-top"
              />
            </motion.div>
          ) : (
            <Image
              src={imageUrl}
              alt={`${name} — ${series}`}
              fill
              sizes={sizesAttr}
              loading={!isGrid ? "eager" : "lazy"}
              fetchPriority={!isGrid ? "high" : undefined}
              draggable={false}
              className={`object-cover object-top transition duration-300 ${
                isGrid ? "hover-zoom-img" : ""
              }`}
            />
          )}

          {/* Inner Rarity Hairline Rim(s) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-1.5 rounded-xl border ${style.innerRim}`}
          />
          {style.innerSecondaryRim && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute ${
                rarity === "SR" ? "inset-[7px]" : "inset-[9px]"
              } rounded-[10px] border ${style.innerSecondaryRim}`}
            />
          )}

          {/* Rarity Corner Ornaments & Crown Crest */}
          <RarityCornerOrnaments rarity={rarity} compact={isGrid} />

          {/* Bottom Layered Scrim for high text contrast */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-slate-950 via-slate-950/75 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-slate-950/60 to-transparent" />

          {/* Foil & Specular Holo Layers (SSR / UR) */}
          {isHoloEnabled && (
            <>
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 mix-blend-color-dodge transition-opacity duration-300 ${
                  rarity === "UR"
                    ? "bg-[linear-gradient(125deg,rgba(244,63,94,0.26),rgba(251,191,36,0.26),rgba(56,189,248,0.28),rgba(168,85,247,0.26))]"
                    : "bg-[linear-gradient(125deg,rgba(251,191,36,0.22),rgba(245,158,11,0.14),rgba(255,255,255,0.2))]"
                } ${isActivePointer ? "opacity-90" : "opacity-45"}`}
              />

              {!isGrid && (
                isUrParallaxTilt ? (
                  <motion.div
                    aria-hidden="true"
                    style={{
                      x: urFoilParallaxX,
                      y: urFoilParallaxY,
                    }}
                    className="pointer-events-none absolute -inset-3.5 will-change-transform"
                  >
                    <div className="holo-foil-pattern absolute inset-0 opacity-60 mix-blend-overlay" />
                    <div className="ur-prismatic-lines absolute inset-0 opacity-75 mix-blend-color-dodge" />
                    {UR_MICRO_SPARKLES.map((sp, idx) => (
                      <span
                        key={idx}
                        style={{
                          top: sp.top,
                          left: sp.left,
                          width: sp.size,
                          height: sp.size,
                          animationDelay: sp.delay,
                          animationDuration: sp.duration,
                        }}
                        className={`ur-micro-sparkle summon-star-4 absolute ${sp.tint} shadow-[0_0_8px_rgba(255,255,255,0.9)]`}
                      />
                    ))}
                  </motion.div>
                ) : (
                  <div
                    aria-hidden="true"
                    className={`holo-foil-pattern pointer-events-none absolute inset-0 mix-blend-overlay ${
                      rarity === "UR" ? "opacity-55" : "opacity-40"
                    }`}
                  />
                )
              )}

              {isUrAnimatedDepth && (
                <div
                  aria-hidden="true"
                  className={`ur-edge-refraction pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200 ${
                    isActivePointer ? "opacity-100" : "opacity-65"
                  }`}
                />
              )}

              {!isGrid && !prefersReducedMotion && (
                <>
                  <div
                    aria-hidden="true"
                    className={`${
                      rarity === "UR"
                        ? "holo-sheen-sweep-ur"
                        : "holo-sheen-sweep"
                    } pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent`}
                  />
                  {rarity === "UR" && (
                    <div
                      aria-hidden="true"
                      style={{ animationDelay: "1.7s" }}
                      className="holo-sheen-sweep-ur pointer-events-none absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-cyan-200/25 to-transparent"
                    />
                  )}
                </>
              )}

              {isInteractive && !prefersReducedMotion && (
                <>
                  <motion.div
                    aria-hidden="true"
                    style={{ background: reactiveFoilBackground }}
                    className={`pointer-events-none absolute inset-0 mix-blend-color-dodge transition-opacity duration-200 ${
                      isActivePointer ? "opacity-95" : "opacity-0"
                    }`}
                  />
                  <motion.div
                    aria-hidden="true"
                    style={{ background: glareBackground }}
                    className={`pointer-events-none absolute inset-0 mix-blend-overlay transition-opacity duration-200 ${
                      isActivePointer ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </>
              )}
            </>
          )}

          {/* SR Subtle Satin Sheen & Soft Glare (Non-Grid Only) */}
          {isSrSatinEnabled && (
            <>
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(216,180,254,0.14),rgba(168,85,247,0.06),rgba(255,255,255,0.12))] transition-opacity duration-300 ${
                  isActivePointer ? "opacity-80" : "opacity-40"
                }`}
              />
              {isInteractive && !prefersReducedMotion && (
                <>
                  <motion.div
                    aria-hidden="true"
                    style={{ background: reactiveFoilBackground }}
                    className={`pointer-events-none absolute inset-0 mix-blend-screen transition-opacity duration-200 ${
                      isActivePointer ? "opacity-75" : "opacity-0"
                    }`}
                  />
                  <motion.div
                    aria-hidden="true"
                    style={{ background: glareBackground }}
                    className={`pointer-events-none absolute inset-0 mix-blend-overlay transition-opacity duration-200 ${
                      isActivePointer ? "opacity-80" : "opacity-0"
                    }`}
                  />
                </>
              )}
            </>
          )}

          {/* Edge Specular Rim Reflection on Tilt (Non-Grid Interactive) */}
          {showTilt && (
            <motion.div
              aria-hidden="true"
              style={{ background: edgeSpecularBackground }}
              className={`pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-soft-light transition-opacity duration-200 ${
                isActivePointer ? "opacity-85" : "opacity-0"
              }`}
            />
          )}

          {/* Top Slot: Non-overlapping Badges */}
          <div className="absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-1.5 sm:inset-x-3 sm:top-3">
            <div className="flex flex-col items-start gap-1">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold tracking-wider shadow ${style.badge}`}
              >
                {rarity === "UR" && <Sparkles className="h-3 w-3" />}
                {style.label}
              </span>
              {isRateUp && (
                <span className="rounded-md border border-rose-300/40 bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white shadow">
                  Rate Up
                </span>
              )}
            </div>

            <div className="flex flex-col items-end gap-1">
              {statusBadge === "NEW" && (
                <span className="rounded-md border border-emerald-300/50 bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-950 shadow">
                  BARU
                </span>
              )}
              {statusBadge === "DUPLICATE" && (
                <span className="rounded-md border border-amber-300/50 bg-amber-400/90 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-950 shadow">
                  DUPLIKAT
                </span>
              )}
              {typeof quantity === "number" && quantity > 1 && (
                <span className="rounded-md border border-white/25 bg-slate-950/90 px-2 py-0.5 text-[11px] font-bold text-amber-300 shadow">
                  x{quantity}
                </span>
              )}
            </div>
          </div>

          {/* Bottom Slot: Name, Series Pill, Optional Description / Dupe Info */}
          <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3">
            <div className="mb-1 flex items-center gap-0.5">
              {Array.from({ length: style.stars }).map((_, idx) => (
                <Star
                  key={idx}
                  className={`h-2.5 w-2.5 ${
                    rarity === "UR"
                      ? "fill-amber-300 text-amber-300"
                      : rarity === "SSR"
                        ? "fill-amber-400 text-amber-400"
                        : rarity === "SR"
                          ? "fill-purple-300 text-purple-300"
                          : "fill-sky-300 text-sky-300"
                  }`}
                />
              ))}
            </div>

            <p className="truncate text-sm font-extrabold tracking-tight text-white drop-shadow sm:text-[15px]">
              {name}
            </p>

            <span
              className={`mt-1 inline-block max-w-full truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.seriesPill}`}
            >
              {series}
            </span>

            {dupeRewardText && (
              <p className="mt-1 truncate text-[10px] font-bold text-amber-300">
                {dupeRewardText}
              </p>
            )}

            {showFrontDescription && (
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-200/90">
                {description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* BACK FACE (for flippable 3D cards) */}
      {flippable && (
        <div
          style={{ transform: "rotateY(180deg)" }}
          className={`backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-2xl ${frameOuterClasses}`}
        >
          <div
            className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br p-4 ${style.innerRadius} ${style.backBg}`}
          >
            {/* Inner Rarity Hairline Rim(s) & Ornaments matching Front Face */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-1.5 rounded-xl border ${style.innerRim}`}
            />
            {style.innerSecondaryRim && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute ${
                  rarity === "SR" ? "inset-[7px]" : "inset-[9px]"
                } rounded-[10px] border ${style.innerSecondaryRim}`}
              />
            )}
            <RarityCornerOrnaments rarity={rarity} compact={isGrid} />

            <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-extrabold tracking-wider ${style.badge}`}
              >
                {style.label}
              </span>
              <div className="flex items-center gap-1.5">
                {isRateUp && (
                  <span className="rounded-md bg-rose-500/85 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    Rate Up
                  </span>
                )}
                {typeof quantity === "number" && quantity > 0 && (
                  <span className="rounded-md border border-white/20 bg-slate-950/80 px-2 py-0.5 text-xs font-bold text-amber-300">
                    x{quantity}
                  </span>
                )}
              </div>
            </div>

            <div className="relative z-10 min-h-0 flex-1 space-y-3 overflow-y-auto py-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Detail Karakter
                </p>
                <h3 className="mt-0.5 text-lg font-extrabold text-white">
                  {name}
                </h3>
                <span
                  className={`mt-1 inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.seriesPill}`}
                >
                  {series}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-200">
                {description ||
                  "Karakter koleksi anime eksklusif dengan sertifikat keaslian RNG server."}
              </p>

              {(statusBadge || dupeRewardText) && (
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 text-xs">
                  {statusBadge === "NEW" && (
                    <p className="font-bold text-emerald-300">
                      Kartu Baru Ditambahkan ke Koleksi!
                    </p>
                  )}
                  {statusBadge === "DUPLICATE" && (
                    <p className="font-bold text-amber-300">
                      Duplikat Dikonversi {dupeRewardText ? `(${dupeRewardText})` : ""}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="relative z-10 flex items-center justify-center gap-1.5 border-t border-white/10 pt-2.5 text-[11px] font-medium text-slate-400">
              <RotateCw className="h-3.5 w-3.5" />
              <span>Ketuk kartu untuk melihat sisi depan</span>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );

  return (
    <div
      className={`[perspective:1000px] ${isGrid ? "holo-card-grid" : ""} ${className}`}
    >
      <div
        role={isActionable ? "button" : undefined}
        tabIndex={isActionable ? 0 : undefined}
        aria-label={
          isActionable
            ? `${name} (${rarity}) — ${flippable ? "ketuk untuk balik kartu" : "ketuk untuk lihat detail"}`
            : undefined
        }
        onClick={handleGridClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        className={`group select-none rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          isInteractive ? "touch-none" : "touch-pan-y"
        } ${isActionable ? "cursor-pointer" : ""}`}
      >
        <div className={shouldIdleFloat ? "holo-idle-float" : undefined}>
          {showTilt ? (
            <motion.div
              ref={cardRef}
              animate={{ scale: isActivePointer ? 1.02 : 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              style={{
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }}
            >
              {frameContent}
            </motion.div>
          ) : (
            <div ref={cardRef}>{frameContent}</div>
          )}
        </div>
      </div>
    </div>
  );
}
