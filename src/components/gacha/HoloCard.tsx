"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "motion/react";
import type { RarityValue } from "@/lib/gacha-rates";

export interface HoloCardProps {
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description?: string | null;
  quantity?: number;
  isRateUp?: boolean;
  className?: string;
}

const RARITY_STYLES: Record<
  RarityValue,
  {
    border: string;
    badge: string;
    glow: string;
    label: string;
  }
> = {
  R: {
    border: "border-sky-400/40",
    badge: "bg-sky-500/90 text-white",
    glow: "shadow-sky-500/15",
    label: "R",
  },
  SR: {
    border: "border-purple-400/50",
    badge: "bg-purple-600/90 text-white",
    glow: "shadow-purple-500/20",
    label: "SR",
  },
  SSR: {
    border: "border-amber-400/75",
    badge: "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950",
    glow: "shadow-amber-500/35",
    label: "SSR",
  },
  UR: {
    border: "border-rose-400/80",
    badge:
      "bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400 text-slate-950",
    glow: "shadow-rose-500/45",
    label: "UR",
  },
};

/**
 * Anime gacha card component.
 * SSR and UR cards feature cursor-reactive 3D tilt and holographic gradient sheen.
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
}: HoloCardProps) {
  const isHoloEnabled = rarity === "SSR" || rarity === "UR";
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 22 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 22 });

  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.42) 0%, rgba(255,215,128,0.18) 28%, rgba(168,85,247,0.14) 52%, transparent 72%)`;

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!isHoloEnabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width;
    const relY = (event.clientY - rect.top) / rect.height;

    rawRotateY.set((relX - 0.5) * 20);
    rawRotateX.set((0.5 - relY) * 20);
    glareX.set(relX * 100);
    glareY.set(relY * 100);
  }

  function handlePointerLeave() {
    setIsHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
    glareX.set(50);
    glareY.set(50);
  }

  const style = RARITY_STYLES[rarity];

  return (
    <div className={`[perspective:900px] ${className}`}>
      <motion.div
        ref={cardRef}
        onPointerEnter={() => isHoloEnabled && setIsHovered(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          isHoloEnabled
            ? {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className={`group relative flex flex-col overflow-hidden rounded-2xl border-2 bg-slate-900 shadow-xl transition-shadow ${style.border} ${style.glow}`}
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-800">
          <Image
            src={imageUrl}
            alt={`${name} — ${series}`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 220px"
            className="object-cover transition duration-300 group-hover:scale-105"
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />

          {isHoloEnabled && (
            <>
              <div
                className={`pointer-events-none absolute inset-0 mix-blend-color-dodge transition-opacity duration-300 ${
                  rarity === "UR"
                    ? "bg-[linear-gradient(125deg,rgba(244,63,94,0.22),rgba(251,191,36,0.24),rgba(56,189,248,0.24),rgba(168,85,247,0.22))]"
                    : "bg-[linear-gradient(125deg,rgba(251,191,36,0.22),rgba(245,158,11,0.16),rgba(255,255,255,0.18))]"
                } ${isHovered ? "opacity-90" : "opacity-45"}`}
              />
              <motion.div
                style={{ background: glareBackground }}
                className={`pointer-events-none absolute inset-0 mix-blend-overlay transition-opacity duration-200 ${
                  isHovered ? "opacity-100" : "opacity-0"
                }`}
              />
            </>
          )}

          <div className="absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between gap-2">
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold tracking-wider shadow ${style.badge}`}
            >
              {style.label}
            </span>

            <div className="flex items-center gap-1.5">
              {isRateUp && (
                <span className="rounded-md bg-rose-500/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
                  Rate Up
                </span>
              )}
              {typeof quantity === "number" && quantity > 1 && (
                <span className="rounded-md border border-white/25 bg-slate-950/85 px-2 py-0.5 text-xs font-bold text-amber-300 shadow">
                  x{quantity}
                </span>
              )}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-3">
            <p className="truncate text-sm font-bold text-white drop-shadow">
              {name}
            </p>
            <p className="truncate text-[11px] font-medium text-slate-300/90">
              {series}
            </p>
            {description && (
              <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-slate-400">
                {description}
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
