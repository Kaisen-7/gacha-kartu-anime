"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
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
    outerBorder: string;
    innerRim: string;
    badge: string;
    seriesPill: string;
    glow: string;
    stars: number;
    label: string;
    backBg: string;
  }
> = {
  R: {
    outerBorder: "border-sky-400/45 bg-slate-900",
    innerRim: "border-sky-300/20",
    badge:
      "border border-sky-300/40 bg-gradient-to-r from-sky-500 to-blue-600 text-white",
    seriesPill: "border-sky-400/25 bg-sky-500/15 text-sky-200",
    glow: "shadow-lg shadow-sky-950/60",
    stars: 2,
    label: "R",
    backBg: "from-slate-900 via-slate-900 to-sky-950/70",
  },
  SR: {
    outerBorder: "border-purple-400/60 bg-slate-900",
    innerRim: "border-fuchsia-300/30",
    badge:
      "border border-fuchsia-300/45 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white",
    seriesPill: "border-purple-400/30 bg-purple-500/15 text-purple-200",
    glow: "shadow-xl shadow-purple-950/60",
    stars: 3,
    label: "SR",
    backBg: "from-slate-900 via-purple-950/40 to-slate-950",
  },
  SSR: {
    outerBorder: "border-transparent bg-slate-950",
    innerRim: "border-amber-200/45",
    badge:
      "border border-amber-200/60 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 text-slate-950",
    seriesPill: "border-amber-400/35 bg-amber-500/15 text-amber-200",
    glow: "shadow-xl shadow-amber-500/25",
    stars: 4,
    label: "SSR",
    backBg: "from-slate-900 via-amber-950/35 to-slate-950",
  },
  UR: {
    outerBorder: "border-transparent bg-slate-950",
    innerRim: "border-white/40",
    badge:
      "border border-white/60 bg-gradient-to-r from-rose-500 via-amber-300 to-cyan-400 text-slate-950",
    seriesPill: "border-rose-400/40 bg-rose-500/20 text-rose-100",
    glow: "shadow-2xl shadow-rose-500/35",
    stars: 5,
    label: "UR",
    backBg: "from-slate-950 via-rose-950/45 to-indigo-950/65",
  },
};

const TAP_DISTANCE_PX = 8;
const TAP_DURATION_MS = 300;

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

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 24 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 24 });

  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.44) 0%, rgba(255,215,128,0.2) 28%, rgba(168,85,247,0.15) 52%, transparent 74%)`;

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
  const isActionable = Boolean(flippable || onSelect);
  const showFrontDescription =
    variant !== "grid" && Boolean(description) && !flippable;

  const sizesAttr =
    variant === "grid"
      ? "(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 220px"
      : "(max-width: 640px) 84vw, 340px";

  const frameContent = (
    <motion.div
      animate={{ rotateY: flippable && isFlipped ? 180 : 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.01 }
          : { type: "spring", stiffness: 240, damping: 24 }
      }
      className="preserve-3d relative aspect-[2/3] w-full"
    >
      {/* FRONT FACE */}
      <div
        className={`backface-hidden relative flex h-full w-full flex-col overflow-hidden rounded-2xl border-2 ${style.outerBorder} ${style.glow}`}
      >
        {/* UR Animated Prismatic Rim */}
        {rarity === "UR" && (
          <div
            aria-hidden="true"
            className="holo-prismatic-border pointer-events-none absolute inset-0 rounded-2xl bg-[linear-gradient(125deg,#fb7185,#fbbf24,#38bdf8,#a855f7,#fb7185)] p-[2px]"
          >
            <div className="h-full w-full rounded-[14px] bg-slate-950" />
          </div>
        )}

        {/* SSR Animated Gold Rim */}
        {rarity === "SSR" && (
          <div
            aria-hidden="true"
            className="holo-gold-border pointer-events-none absolute inset-0 rounded-2xl bg-[linear-gradient(125deg,#fbbf24,#f59e0b,#fde68a,#f59e0b)] p-[2px]"
          >
            <div className="h-full w-full rounded-[14px] bg-slate-950" />
          </div>
        )}

        {/* Artwork Container */}
        <div
          className={`relative h-full w-full overflow-hidden rounded-[14px] bg-slate-900 ${
            rarity === "UR" || rarity === "SSR"
              ? "m-[2px] h-[calc(100%-4px)] w-[calc(100%-4px)]"
              : ""
          }`}
        >
          <Image
            src={imageUrl}
            alt={`${name} — ${series}`}
            fill
            sizes={sizesAttr}
            loading={variant !== "grid" ? "eager" : "lazy"}
            fetchPriority={variant !== "grid" ? "high" : undefined}
            draggable={false}
            className={`object-cover object-top transition duration-300 ${
              variant === "grid" ? "hover-zoom-img" : ""
            }`}
          />

          {/* Inner Rarity Hairline Rim */}
          <div
            className={`pointer-events-none absolute inset-1.5 rounded-xl border ${style.innerRim}`}
          />

          {/* UR & SSR Corner Ornaments */}
          {(rarity === "UR" || rarity === "SSR") && (
            <>
              <span className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 rounded-tl border-l-2 border-t-2 border-amber-200/75" />
              <span className="pointer-events-none absolute right-2 top-2 h-2.5 w-2.5 rounded-tr border-r-2 border-t-2 border-amber-200/75" />
              <span className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 rounded-bl border-b-2 border-l-2 border-amber-200/75" />
              <span className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 rounded-br border-b-2 border-r-2 border-amber-200/75" />
            </>
          )}

          {/* Bottom Layered Scrim for high text contrast */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-slate-950 via-slate-950/75 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-slate-950/60 to-transparent" />

          {/* Foil & Specular Holo Layers */}
          {isHoloEnabled && (
            <>
              <div
                className={`pointer-events-none absolute inset-0 mix-blend-color-dodge transition-opacity duration-300 ${
                  rarity === "UR"
                    ? "bg-[linear-gradient(125deg,rgba(244,63,94,0.24),rgba(251,191,36,0.24),rgba(56,189,248,0.26),rgba(168,85,247,0.24))]"
                    : "bg-[linear-gradient(125deg,rgba(251,191,36,0.22),rgba(245,158,11,0.14),rgba(255,255,255,0.18))]"
                } ${isActivePointer ? "opacity-90" : "opacity-45"}`}
              />

              {variant !== "grid" && (
                <div
                  aria-hidden="true"
                  className="holo-sheen-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                />
              )}

              {isInteractive && (
                <motion.div
                  style={{ background: glareBackground }}
                  className={`pointer-events-none absolute inset-0 mix-blend-overlay transition-opacity duration-200 ${
                    isActivePointer ? "opacity-100" : "opacity-0"
                  }`}
                />
              )}
            </>
          )}

          {/* Top Slot: Non-overlapping Badges */}
          <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1.5 sm:inset-x-2.5 sm:top-2.5">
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
          className={`backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border-2 bg-gradient-to-br p-4 shadow-2xl ${style.outerBorder} ${style.backBg}`}
        >
          {rarity === "UR" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-rose-400/70"
            />
          )}
          {rarity === "SSR" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-amber-400/70"
            />
          )}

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
      )}
    </motion.div>
  );

  return (
    <div className={`[perspective:1000px] ${className}`}>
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
        {showTilt ? (
          <motion.div
            ref={cardRef}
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
  );
}
