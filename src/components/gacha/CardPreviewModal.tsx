"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { BookOpen, Check, Layers, RotateCw, Share2, X } from "lucide-react";
import type { RarityValue } from "@/lib/gacha-rates";
import { isShareableRarity, shareRareCard } from "@/lib/share-card";
import { soundManager } from "@/lib/sound";
import { HoloCard } from "./HoloCard";

export interface CardPreviewData {
  id?: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description?: string | null;
  quantity?: number;
  isRateUp?: boolean;
  statusBadge?: "NEW" | "DUPLICATE";
  dupeRewardText?: string;
}

export interface CardPreviewModalProps {
  card: CardPreviewData | null;
  onClose: () => void;
}

function CardPreviewDialogBody({
  card,
  onClose,
}: {
  card: CardPreviewData;
  onClose: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [isFlipped, setIsFlipped] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const canShare = isShareableRarity(card.rarity);

  async function handleShare() {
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

  const hasRareHalo = card.rarity === "UR" || card.rarity === "SSR";

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview kartu ${card.name}`}
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReducedMotion ? 0.12 : 0.18 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-start overflow-x-hidden overflow-y-auto bg-slate-950/88 p-4 backdrop-blur-md"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={
          prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }
        }
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
        transition={
          prefersReducedMotion
            ? { duration: 0.12 }
            : { type: "spring", stiffness: 300, damping: 26 }
        }
        className="relative my-auto flex w-full max-w-md flex-col items-center gap-4 py-4"
      >
        <div className="relative flex w-full items-center justify-center">
          {hasRareHalo && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute h-72 w-72 rounded-full blur-2xl ${
                card.rarity === "UR"
                  ? "bg-[radial-gradient(circle,_rgba(244,114,182,0.34),rgba(251,191,36,0.22),rgba(56,189,248,0.28),transparent_72%)]"
                  : "bg-[radial-gradient(circle,_rgba(251,191,36,0.34),rgba(245,158,11,0.18),transparent_72%)]"
              }`}
            />
          )}
          <div className="relative z-10 w-[min(78vw,320px)]">
            <HoloCard
              name={card.name}
              series={card.series}
              rarity={card.rarity}
              imageUrl={card.imageUrl}
              description={card.description}
              quantity={card.quantity}
              isRateUp={card.isRateUp}
              statusBadge={card.statusBadge}
              dupeRewardText={card.dupeRewardText}
              variant="preview"
              interactive={true}
              flippable={true}
              isFlipped={isFlipped}
              onFlipChange={setIsFlipped}
            />
          </div>
        </div>

        <p className="text-center text-xs font-medium text-slate-300">
          Geser kartu untuk tilt 3D · Ketuk untuk balik
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundManager.playFlip();
              setIsFlipped((prev) => !prev);
            }}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <RotateCw className="h-4 w-4 text-sky-400" />
            Balik Kartu
          </button>

          {canShare && (
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              {shareFeedback ? (
                <Check className="h-4 w-4" />
              ) : (
                <Share2 className="h-4 w-4" />
              )}
              {shareFeedback ?? "Bagikan"}
            </button>
          )}

          {card.id && (
            <Link
              href={`/cards/${card.id}`}
              data-testid="modal-card-detail-link"
              onClick={() => {
                soundManager.playClick();
                onClose();
              }}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-sm font-bold text-amber-100 transition hover:bg-amber-500/25"
            >
              <BookOpen className="h-4 w-4 text-amber-300" />
              Detail Karakter
            </Link>
          )}

          <Link
            href="/inventory"
            onClick={() => soundManager.playClick()}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Layers className="h-4 w-4 text-indigo-400" />
            Lihat di Inventaris
          </Link>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            aria-label="Tutup preview"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/20"
          >
            <X className="h-4 w-4" />
            Tutup
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Touch-first interactive preview modal with 3D drag tilt, card flip,
 * and UR/SSR social sharing.
 */
export function CardPreviewModal({ card, onClose }: CardPreviewModalProps) {
  if (!card) return null;
  const key = `${card.name}:${card.rarity}:${card.imageUrl}:${card.statusBadge ?? ""}`;
  return <CardPreviewDialogBody key={key} card={card} onClose={onClose} />;
}
