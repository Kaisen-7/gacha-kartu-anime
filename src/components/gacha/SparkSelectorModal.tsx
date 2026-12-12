"use client";

import { useEffect } from "react";
import Image from "next/image";
import { Check, Sparkles, Star, X } from "lucide-react";
import { SPARK_THRESHOLD } from "@/lib/gacha-rates";
import { soundManager } from "@/lib/sound";
import type { BannerCardItem } from "./BannerView";

export interface SparkSelectorModalProps {
  isOpen: boolean;
  bannerTitle: string;
  urCards: BannerCardItem[];
  currentTargetCardId: string | null;
  sparkPoints: number;
  isSaving: boolean;
  onSelect: (cardId: string) => void;
  onClose: () => void;
}

export function SparkSelectorModal({
  isOpen,
  bannerTitle,
  urCards,
  currentTargetCardId,
  sparkPoints,
  isSaving,
  onSelect,
  onClose,
}: SparkSelectorModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isSaving) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const sortedUrCards = [...urCards].sort((a, b) => {
    if (a.isRateUp !== b.isRateUp) return a.isRateUp ? -1 : 1;
    return a.name.localeCompare(b.name, "id");
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Target Wishlist Spark UR"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          soundManager.playClick();
          onClose();
        }
      }}
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-400/25 bg-slate-900 p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Wishlist / Spark Target</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Pilih 1 Kartu UR Target
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              {bannerTitle} · Poin Spark saat ini:{" "}
              <strong className="text-amber-200">
                {sparkPoints} / {SPARK_THRESHOLD}
              </strong>
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            aria-label="Tutup modal pilihan target Spark"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-3 text-xs leading-relaxed text-indigo-100">
          Kumpulkan <strong>{SPARK_THRESHOLD} poin Spark</strong> di banner ini
          (1 pull = 1 poin) untuk langsung mengklaim kartu UR pilihan Anda.
          Mengganti target kapan saja <strong>tidak mereset poin Spark</strong>,
          dan Spark terpisah dari pity 120/150 maupun 50/50.
        </div>

        {sortedUrCards.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
            Banner ini tidak memiliki kartu UR yang dapat dipilih.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {sortedUrCards.map((card) => {
              const isSelected = card.id === currentTargetCardId;
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    soundManager.playClick();
                    onSelect(card.id);
                  }}
                  className={`flex min-h-[76px] w-full items-center gap-3 rounded-xl border p-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? "border-amber-400/70 bg-gradient-to-r from-amber-500/20 via-rose-500/10 to-indigo-500/15 shadow-md"
                      : "border-white/10 bg-slate-950/70 hover:border-amber-300/45 hover:bg-slate-950"
                  }`}
                >
                  <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-slate-900">
                    <Image
                      src={card.imageUrl}
                      alt={card.name}
                      fill
                      sizes="48px"
                      className="object-cover object-top"
                    />
                    <span className="absolute left-0.5 top-0.5 rounded bg-gradient-to-r from-rose-500 via-amber-300 to-cyan-400 px-1 py-0.5 text-[8px] font-extrabold leading-none text-slate-950">
                      UR
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-white">
                        {card.name}
                      </p>
                      {card.isRateUp && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-200">
                          <Star className="h-2.5 w-2.5 fill-rose-300 text-rose-300" />
                          Rate Up
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {card.series}
                    </p>
                    {isSelected && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                        <Check className="h-3.5 w-3.5" />
                        Target Aktif
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
