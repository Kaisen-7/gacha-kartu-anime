"use client";

import { motion } from "motion/react";
import { Sparkles } from "lucide-react";
import type { RarityValue } from "@/lib/gacha-rates";

interface BurstParticle {
  x: number;
  y: number;
  delay: number;
  size: string;
  color: string;
}

interface SparkleDrop {
  left: string;
  top: string;
  delay: string;
  duration: string;
  size: string;
  color: string;
}

const SR_BURST_PARTICLES: BurstParticle[] = [
  { x: -95, y: -60, delay: 0.04, size: "h-2.5 w-2.5", color: "bg-fuchsia-300" },
  { x: 98, y: -55, delay: 0.07, size: "h-2.5 w-2.5", color: "bg-purple-300" },
  { x: -85, y: 72, delay: 0.1, size: "h-2 w-2", color: "bg-violet-300" },
  { x: 90, y: 76, delay: 0.08, size: "h-2 w-2", color: "bg-fuchsia-200" },
  { x: 0, y: -112, delay: 0.03, size: "h-3 w-3", color: "bg-purple-200" },
  { x: 0, y: 110, delay: 0.12, size: "h-2 w-2", color: "bg-fuchsia-300" },
];

const SSR_AURA_PARTICLES: BurstParticle[] = [
  { x: -120, y: -85, delay: 0.04, size: "h-2.5 w-2.5", color: "bg-amber-200" },
  { x: 122, y: -80, delay: 0.08, size: "h-3 w-3", color: "bg-yellow-200" },
  { x: -135, y: 10, delay: 0.12, size: "h-2.5 w-2.5", color: "bg-amber-300" },
  { x: 138, y: 15, delay: 0.1, size: "h-2.5 w-2.5", color: "bg-orange-200" },
  { x: -100, y: 95, delay: 0.14, size: "h-2.5 w-2.5", color: "bg-yellow-300" },
  { x: 105, y: 95, delay: 0.11, size: "h-2.5 w-2.5", color: "bg-amber-200" },
  { x: 0, y: -132, delay: 0.02, size: "h-3 w-3", color: "bg-amber-100" },
  { x: 0, y: 128, delay: 0.15, size: "h-2.5 w-2.5", color: "bg-yellow-200" },
  { x: -64, y: -118, delay: 0.06, size: "h-2 w-2", color: "bg-amber-300" },
  { x: 68, y: -114, delay: 0.09, size: "h-2 w-2", color: "bg-yellow-200" },
];

const SSR_REVEAL_BURST: BurstParticle[] = [
  ...SSR_AURA_PARTICLES,
  { x: -148, y: -42, delay: 0.07, size: "h-2.5 w-2.5", color: "bg-yellow-100" },
  { x: 148, y: -38, delay: 0.09, size: "h-2.5 w-2.5", color: "bg-amber-200" },
  { x: -62, y: 124, delay: 0.13, size: "h-2 w-2", color: "bg-orange-200" },
  { x: 66, y: 120, delay: 0.14, size: "h-2 w-2", color: "bg-amber-100" },
];

const SSR_SPARKLE_RAIN: SparkleDrop[] = [
  { left: "14%", top: "6%", delay: "0.05s", duration: "1.45s", size: "h-2.5 w-2.5", color: "bg-amber-200" },
  { left: "26%", top: "2%", delay: "0.28s", duration: "1.65s", size: "h-2 w-2", color: "bg-yellow-100" },
  { left: "38%", top: "8%", delay: "0.14s", duration: "1.55s", size: "h-3 w-3", color: "bg-amber-300" },
  { left: "52%", top: "4%", delay: "0.36s", duration: "1.5s", size: "h-2 w-2", color: "bg-yellow-200" },
  { left: "65%", top: "7%", delay: "0.18s", duration: "1.6s", size: "h-2.5 w-2.5", color: "bg-amber-100" },
  { left: "76%", top: "3%", delay: "0.42s", duration: "1.4s", size: "h-2 w-2", color: "bg-orange-200" },
  { left: "86%", top: "9%", delay: "0.22s", duration: "1.7s", size: "h-2.5 w-2.5", color: "bg-yellow-200" },
  { left: "44%", top: "10%", delay: "0.55s", duration: "1.5s", size: "h-2 w-2", color: "bg-amber-200" },
];

const UR_AURA_PARTICLES: BurstParticle[] = [
  { x: -140, y: -100, delay: 0.02, size: "h-3 w-3", color: "bg-rose-300" },
  { x: 142, y: -96, delay: 0.05, size: "h-3.5 w-3.5", color: "bg-cyan-300" },
  { x: -155, y: 12, delay: 0.08, size: "h-2.5 w-2.5", color: "bg-amber-200" },
  { x: 158, y: 18, delay: 0.06, size: "h-3 w-3", color: "bg-fuchsia-300" },
  { x: -120, y: 112, delay: 0.1, size: "h-3 w-3", color: "bg-sky-300" },
  { x: 124, y: 116, delay: 0.09, size: "h-3.5 w-3.5", color: "bg-yellow-200" },
  { x: 0, y: -152, delay: 0.03, size: "h-3.5 w-3.5", color: "bg-white" },
  { x: 0, y: 146, delay: 0.12, size: "h-3 w-3", color: "bg-rose-200" },
  { x: -72, y: -134, delay: 0.07, size: "h-2.5 w-2.5", color: "bg-amber-300" },
  { x: 76, y: -132, delay: 0.11, size: "h-2.5 w-2.5", color: "bg-emerald-200" },
  { x: -78, y: 132, delay: 0.14, size: "h-2.5 w-2.5", color: "bg-violet-300" },
  { x: 82, y: 130, delay: 0.13, size: "h-2.5 w-2.5", color: "bg-cyan-200" },
  { x: -148, y: -44, delay: 0.04, size: "h-2.5 w-2.5", color: "bg-white" },
  { x: 150, y: -42, delay: 0.08, size: "h-2.5 w-2.5", color: "bg-rose-200" },
  { x: -138, y: 68, delay: 0.12, size: "h-2 w-2", color: "bg-cyan-200" },
  { x: 140, y: 72, delay: 0.11, size: "h-2 w-2", color: "bg-amber-200" },
];

const UR_REVEAL_BURST: BurstParticle[] = [
  ...UR_AURA_PARTICLES,
  { x: -42, y: -158, delay: 0.05, size: "h-2.5 w-2.5", color: "bg-cyan-100" },
  { x: 46, y: -156, delay: 0.07, size: "h-2.5 w-2.5", color: "bg-rose-200" },
  { x: -44, y: 154, delay: 0.13, size: "h-2.5 w-2.5", color: "bg-amber-100" },
  { x: 48, y: 152, delay: 0.15, size: "h-2.5 w-2.5", color: "bg-fuchsia-200" },
];

const UR_SPARKLE_RAIN: SparkleDrop[] = [
  { left: "8%", top: "4%", delay: "0.02s", duration: "1.4s", size: "h-2.5 w-2.5", color: "bg-rose-200" },
  { left: "15%", top: "8%", delay: "0.24s", duration: "1.6s", size: "h-3 w-3", color: "bg-cyan-200" },
  { left: "22%", top: "2%", delay: "0.12s", duration: "1.5s", size: "h-2 w-2", color: "bg-amber-200" },
  { left: "29%", top: "6%", delay: "0.38s", duration: "1.7s", size: "h-2.5 w-2.5", color: "bg-white" },
  { left: "36%", top: "3%", delay: "0.18s", duration: "1.45s", size: "h-2 w-2", color: "bg-fuchsia-200" },
  { left: "43%", top: "9%", delay: "0.46s", duration: "1.55s", size: "h-3 w-3", color: "bg-amber-100" },
  { left: "50%", top: "2%", delay: "0.08s", duration: "1.65s", size: "h-2.5 w-2.5", color: "bg-cyan-100" },
  { left: "57%", top: "7%", delay: "0.3s", duration: "1.45s", size: "h-2 w-2", color: "bg-rose-300" },
  { left: "64%", top: "4%", delay: "0.16s", duration: "1.6s", size: "h-3 w-3", color: "bg-white" },
  { left: "71%", top: "8%", delay: "0.42s", duration: "1.5s", size: "h-2 w-2", color: "bg-violet-200" },
  { left: "78%", top: "3%", delay: "0.22s", duration: "1.7s", size: "h-2.5 w-2.5", color: "bg-amber-200" },
  { left: "85%", top: "6%", delay: "0.34s", duration: "1.45s", size: "h-2.5 w-2.5", color: "bg-cyan-200" },
  { left: "92%", top: "5%", delay: "0.1s", duration: "1.55s", size: "h-2 w-2", color: "bg-rose-200" },
  { left: "19%", top: "12%", delay: "0.56s", duration: "1.6s", size: "h-2 w-2", color: "bg-white" },
  { left: "61%", top: "11%", delay: "0.52s", duration: "1.5s", size: "h-2.5 w-2.5", color: "bg-fuchsia-200" },
  { left: "81%", top: "10%", delay: "0.6s", duration: "1.65s", size: "h-2 w-2", color: "bg-amber-100" },
];

export function SummonAuraEffects({
  rarity,
  reducedMotion,
}: {
  rarity: RarityValue;
  reducedMotion: boolean;
}) {
  if (reducedMotion) {
    const staticHalo =
      rarity === "UR"
        ? "from-rose-400/35 via-amber-300/25 to-cyan-400/30"
        : rarity === "SSR"
          ? "from-amber-300/35 via-yellow-400/20 to-transparent"
          : rarity === "SR"
            ? "from-fuchsia-400/30 via-purple-500/20 to-transparent"
            : "from-sky-400/25 via-blue-500/15 to-transparent";
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-52 w-52 rounded-full bg-gradient-to-tr blur-xl ${staticHalo}`}
      />
    );
  }

  if (rarity === "R") {
    return (
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.78, opacity: 0.75 }}
        animate={{ scale: [0.85, 1.38], opacity: [0.7, 0] }}
        transition={{ duration: 0.95, ease: "easeOut" }}
        className="pointer-events-none absolute h-40 w-40 rounded-full border-2 border-sky-300/75"
      />
    );
  }

  if (rarity === "SR") {
    return (
      <>
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.75, opacity: 0.85 }}
          animate={{ scale: [0.85, 1.48], opacity: [0.8, 0] }}
          transition={{ duration: 1.05, ease: "easeOut" }}
          className="pointer-events-none absolute h-40 w-40 rounded-full border-2 border-purple-400/80"
        />
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.7, opacity: 0.75 }}
          animate={{ scale: [0.78, 1.65], opacity: [0.65, 0] }}
          transition={{ duration: 1.15, delay: 0.16, ease: "easeOut" }}
          className="pointer-events-none absolute h-40 w-40 rounded-full border border-fuchsia-300/70"
        />
        {SR_BURST_PARTICLES.map((p, idx) => (
          <motion.span
            key={`aura-sr-p-${idx}`}
            aria-hidden="true"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
            animate={{
              x: p.x * 0.75,
              y: p.y * 0.75,
              opacity: [0, 0.95, 0],
              scale: [0.2, 1.1, 0.25],
            }}
            transition={{ duration: 1.0, delay: p.delay, ease: "easeOut" }}
            className={`summon-star-4 pointer-events-none absolute ${p.size} ${p.color}`}
          />
        ))}
      </>
    );
  }

  if (rarity === "SSR") {
    return (
      <>
        {/* 2 expanding golden rings */}
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.8, opacity: 0.9 }}
          animate={{ scale: [0.85, 1.6], opacity: [0.88, 0] }}
          transition={{ duration: 1.4, ease: "easeOut" }}
          className="pointer-events-none absolute h-40 w-40 rounded-full border-2 border-amber-300/90"
        />
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.72, opacity: 0.85 }}
          animate={{ scale: [0.76, 1.85], opacity: [0.75, 0] }}
          transition={{ duration: 1.5, delay: 0.22, ease: "easeOut" }}
          className="pointer-events-none absolute h-40 w-40 rounded-full border border-yellow-200/75"
        />

        {/* 2 crossing light sweeps */}
        <motion.div
          aria-hidden="true"
          initial={{ x: -170, opacity: 0 }}
          animate={{ x: 170, opacity: [0, 0.95, 0] }}
          transition={{ duration: 0.95, delay: 0.25, ease: "easeInOut" }}
          className="pointer-events-none absolute h-1.5 w-52 -rotate-12 bg-gradient-to-r from-transparent via-amber-200 to-transparent"
        />
        <motion.div
          aria-hidden="true"
          initial={{ x: 170, opacity: 0 }}
          animate={{ x: -170, opacity: [0, 0.85, 0] }}
          transition={{ duration: 0.95, delay: 0.55, ease: "easeInOut" }}
          className="pointer-events-none absolute h-1 w-48 rotate-12 bg-gradient-to-r from-transparent via-yellow-100 to-transparent"
        />

        {/* 10 4-point star particles: gather -> converge -> burst */}
        {SSR_AURA_PARTICLES.map((p, idx) => (
          <motion.span
            key={`aura-ssr-p-${idx}`}
            aria-hidden="true"
            initial={{ x: p.x * 1.1, y: p.y * 1.1, opacity: 0, scale: 0.3 }}
            animate={{
              x: [p.x * 1.1, p.x * 0.2, p.x * 0.92],
              y: [p.y * 1.1, p.y * 0.2, p.y * 0.92],
              opacity: [0, 1, 0.95, 0],
              scale: [0.3, 0.85, 1.35, 0.25],
            }}
            transition={{
              duration: 1.55,
              delay: p.delay,
              times: [0, 0.45, 0.78, 1],
              ease: "easeInOut",
            }}
            className={`summon-star-4 pointer-events-none absolute ${p.size} ${p.color}`}
          />
        ))}
      </>
    );
  }

  // UR: 3 rings + rising prismatic god-rays + 16 star particles + climax flash
  return (
    <>
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.75 }}
        animate={{ opacity: [0, 0.35, 0.6], scale: [0.8, 1.05, 1.15] }}
        transition={{ duration: 1.9, ease: "easeInOut" }}
        className="summon-godrays summon-godrays-ur pointer-events-none absolute h-[340px] w-[340px] rounded-full"
      />
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360, scale: [0.94, 1.14, 1] }}
        transition={{ duration: 1.95, ease: "linear" }}
        className="pointer-events-none absolute h-52 w-52 rounded-full border-2 border-dashed border-rose-300/85"
      />
      <motion.div
        aria-hidden="true"
        animate={{ rotate: -360, scale: [1.06, 0.92, 1.1] }}
        transition={{ duration: 1.95, ease: "linear" }}
        className="pointer-events-none absolute h-44 w-44 rounded-full border-2 border-cyan-300/85"
      />
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.75, opacity: 0.85 }}
        animate={{ scale: [0.8, 1.75], opacity: [0.85, 0] }}
        transition={{ duration: 1.6, delay: 0.3, ease: "easeOut" }}
        className="pointer-events-none absolute h-48 w-48 rounded-full border border-amber-200/85"
      />

      {/* Prismatic crossing sweeps */}
      <motion.div
        aria-hidden="true"
        initial={{ x: -190, opacity: 0 }}
        animate={{ x: 190, opacity: [0, 1, 0] }}
        transition={{ duration: 1.0, delay: 0.2, ease: "easeInOut" }}
        className="pointer-events-none absolute h-2 w-56 -rotate-12 bg-gradient-to-r from-rose-300 via-amber-200 to-cyan-300"
      />
      <motion.div
        aria-hidden="true"
        initial={{ x: 190, opacity: 0 }}
        animate={{ x: -190, opacity: [0, 0.9, 0] }}
        transition={{ duration: 1.0, delay: 0.65, ease: "easeInOut" }}
        className="pointer-events-none absolute h-1.5 w-52 rotate-12 bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300"
      />

      {/* 16 prismatic star particles */}
      {UR_AURA_PARTICLES.map((p, idx) => (
        <motion.span
          key={`aura-ur-p-${idx}`}
          aria-hidden="true"
          initial={{ x: p.x * 1.12, y: p.y * 1.12, opacity: 0, scale: 0.25 }}
          animate={{
            x: [p.x * 1.12, p.x * 0.16, p.x * 0.95],
            y: [p.y * 1.12, p.y * 0.16, p.y * 0.95],
            opacity: [0, 1, 1, 0],
            scale: [0.25, 0.85, 1.45, 0.2],
          }}
          transition={{
            duration: 1.85,
            delay: p.delay,
            times: [0, 0.48, 0.8, 1],
            ease: "easeInOut",
          }}
          className={`summon-star-4 pointer-events-none absolute ${p.size} ${p.color}`}
        />
      ))}

      {/* Brief climax flash near end of UR aura */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 0.42, 0] }}
        transition={{ duration: 2.0, times: [0, 0.8, 0.93, 1], ease: "easeOut" }}
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden bg-[radial-gradient(circle,_rgba(255,255,255,0.9),rgba(244,114,182,0.45),rgba(56,189,248,0.28),transparent_72%)]"
      />
    </>
  );
}

export function SummonRevealEffects({
  rarity,
  reducedMotion,
}: {
  rarity: RarityValue;
  reducedMotion: boolean;
}) {
  const radialGlowClass =
    rarity === "UR"
      ? "from-rose-400/50 via-amber-300/35 to-cyan-400/25"
      : rarity === "SSR"
        ? "from-amber-300/45 via-yellow-500/25 to-transparent"
        : rarity === "SR"
          ? "from-fuchsia-400/35 via-purple-500/20 to-transparent"
          : "from-sky-400/25 via-blue-500/15 to-transparent";

  if (reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-64 w-64 rounded-full bg-gradient-to-tr blur-2xl ${radialGlowClass}`}
      />
    );
  }

  if (rarity === "R") {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-60 w-60 rounded-full bg-gradient-to-tr blur-2xl ${radialGlowClass}`}
      />
    );
  }

  if (rarity === "SR") {
    return (
      <>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute h-64 w-64 rounded-full bg-gradient-to-tr blur-2xl ${radialGlowClass}`}
        />
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.7, opacity: 0.85 }}
          animate={{ scale: 1.5, opacity: 0 }}
          transition={{ duration: 0.65, ease: "easeOut" }}
          className="pointer-events-none absolute h-56 w-56 rounded-full border-2 border-purple-400/80"
        />
        {SR_BURST_PARTICLES.map((p, idx) => (
          <motion.span
            key={`rev-sr-p-${idx}`}
            aria-hidden="true"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.25 }}
            animate={{
              x: p.x,
              y: p.y,
              opacity: [0, 1, 0],
              scale: [0.25, 1.15, 0.2],
            }}
            transition={{ duration: 0.65, delay: p.delay, ease: "easeOut" }}
            className={`summon-star-4 pointer-events-none absolute ${p.size} ${p.color}`}
          />
        ))}
      </>
    );
  }

  if (rarity === "SSR") {
    return (
      <>
        {/* Controlled golden flash (peak 0.35, 240 ms) */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.35, 0] }}
          transition={{ duration: 0.24, ease: "easeOut" }}
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden bg-[radial-gradient(circle,_rgba(254,243,199,0.92),rgba(251,191,36,0.45),transparent_72%)]"
        />

        {/* Slow rotating golden god-rays */}
        <div
          aria-hidden="true"
          className="summon-godrays summon-godrays-ssr pointer-events-none absolute h-[420px] w-[420px] rounded-full opacity-75"
        />

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute h-72 w-72 rounded-full bg-gradient-to-tr blur-2xl ${radialGlowClass}`}
        />

        {/* Dual golden shockwaves */}
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.72, opacity: 0.92 }}
          animate={{ scale: 1.62, opacity: 0 }}
          transition={{ duration: 0.85, ease: "easeOut" }}
          className="pointer-events-none absolute h-56 w-56 rounded-full border-2 border-amber-300/90"
        />
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.65, opacity: 0.8 }}
          animate={{ scale: 1.85, opacity: 0 }}
          transition={{ duration: 0.98, delay: 0.12, ease: "easeOut" }}
          className="pointer-events-none absolute h-56 w-56 rounded-full border border-yellow-200/75"
        />

        {/* 14 golden star burst particles */}
        {SSR_REVEAL_BURST.map((p, idx) => (
          <motion.span
            key={`rev-ssr-p-${idx}`}
            aria-hidden="true"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.25 }}
            animate={{
              x: p.x,
              y: p.y,
              opacity: [0, 1, 0],
              scale: [0.3, 1.25, 0.2],
            }}
            transition={{ duration: 0.95, delay: p.delay, ease: "easeOut" }}
            className={`summon-star-4 pointer-events-none absolute ${p.size} ${p.color}`}
          />
        ))}

        {/* 8 falling golden sparkles */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
        >
          {SSR_SPARKLE_RAIN.map((s, idx) => (
            <span
              key={`ssr-rain-${idx}`}
              style={{
                left: s.left,
                top: s.top,
                animationDelay: s.delay,
                animationDuration: s.duration,
              }}
              className={`summon-sparkle-fall summon-star-4 absolute ${s.size} ${s.color}`}
            />
          ))}
        </div>
      </>
    );
  }

  // UR: Controlled prismatic flash (peak 0.55, 260 ms) + god-rays + dual shockwaves + 2 orbital rings + 20 burst + 16 rain
  return (
    <>
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.55, 0] }}
        transition={{ duration: 0.26, ease: "easeOut" }}
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden bg-[radial-gradient(circle,_rgba(255,255,255,0.95),rgba(244,114,182,0.5),rgba(56,189,248,0.35),transparent_74%)]"
      />

      {/* Rotating prismatic god-rays */}
      <div
        aria-hidden="true"
        className="summon-godrays summon-godrays-ur pointer-events-none absolute h-[480px] w-[480px] rounded-full opacity-85"
      />

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-72 w-72 rounded-full bg-gradient-to-tr blur-2xl ${radialGlowClass}`}
      />

      {/* Dual prismatic shockwaves */}
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.7, opacity: 0.95 }}
        animate={{ scale: 1.75, opacity: 0 }}
        transition={{ duration: 0.85, ease: "easeOut" }}
        className="pointer-events-none absolute h-60 w-60 rounded-full border-2 border-rose-300/90"
      />
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.62, opacity: 0.85 }}
        animate={{ scale: 2.0, opacity: 0 }}
        transition={{ duration: 1.0, delay: 0.1, ease: "easeOut" }}
        className="pointer-events-none absolute h-60 w-60 rounded-full border border-cyan-300/80"
      />

      {/* Counter-rotating orbital rings */}
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        className="pointer-events-none absolute h-80 w-80 rounded-full border-2 border-dashed border-rose-300/70"
      />
      <motion.div
        aria-hidden="true"
        animate={{ rotate: -360 }}
        transition={{ duration: 7.5, repeat: Infinity, ease: "linear" }}
        className="pointer-events-none absolute h-72 w-72 rounded-full border border-cyan-300/70"
      />

      {/* 20 prismatic star burst particles */}
      {UR_REVEAL_BURST.map((p, idx) => (
        <motion.span
          key={`rev-ur-p-${idx}`}
          aria-hidden="true"
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
          animate={{
            x: p.x * 0.9,
            y: p.y * 0.9,
            opacity: [0, 1, 0],
            scale: [0.3, 1.4, 0.2],
          }}
          transition={{ duration: 1.15, delay: p.delay, ease: "easeOut" }}
          className={`summon-star-4 pointer-events-none absolute ${p.size} ${p.color}`}
        />
      ))}

      {/* 16 falling prismatic sparkles */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
      >
        {UR_SPARKLE_RAIN.map((s, idx) => (
          <span
            key={`ur-rain-${idx}`}
            style={{
              left: s.left,
              top: s.top,
              animationDelay: s.delay,
              animationDuration: s.duration,
            }}
            className={`summon-sparkle-fall summon-star-4 absolute ${s.size} ${s.color}`}
          />
        ))}
      </div>
    </>
  );
}

export function SummonRarityBanner({
  rarity,
  reducedMotion,
}: {
  rarity: RarityValue;
  reducedMotion: boolean;
}) {
  if (rarity !== "SSR" && rarity !== "UR") return null;

  const isUr = rarity === "UR";
  const label = isUr ? "ULTRA RARE SUMMON!!" : "SUPER SUPER RARE!";

  return (
    <motion.div
      initial={
        reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.38, y: -8 }
      }
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      transition={
        reducedMotion
          ? { duration: 0.15 }
          : {
              delay: isUr ? 0.16 : 0.14,
              type: "spring",
              stiffness: 360,
              damping: 22,
            }
      }
      className={`relative mb-2.5 inline-flex items-center gap-1.5 overflow-hidden rounded-full border px-4 py-1 text-[11px] font-black uppercase tracking-widest shadow-lg ${
        isUr
          ? "border-rose-300/70 bg-gradient-to-r from-rose-500/35 via-amber-400/35 to-cyan-400/35 text-amber-100"
          : "border-amber-300/65 bg-gradient-to-r from-amber-500/30 via-yellow-400/30 to-orange-500/30 text-amber-100"
      }`}
    >
      <Sparkles className="h-3.5 w-3.5 text-amber-200" />
      <span>{label}</span>
      {!reducedMotion && (
        <span
          aria-hidden="true"
          className="holo-sheen-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
      )}
    </motion.div>
  );
}
