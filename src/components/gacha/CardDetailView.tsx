"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Lock,
  RotateCw,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import type { RarityValue } from "@/lib/gacha-rates";
import { formatWibDateTimeLabel } from "@/lib/pull-image";
import { soundManager } from "@/lib/sound";
import { HoloCard } from "./HoloCard";

export interface CardDetailBannerDTO {
  id: string;
  title: string;
  isRateUp: boolean;
  isEvent: boolean;
}

export interface RelatedSeriesCardDTO {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
}

export interface CardDetailData {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  isLimited: boolean;
  activeBanners: CardDetailBannerDTO[];
  ownerCount: number;
  totalUsers: number;
  relatedCards: RelatedSeriesCardDTO[];
  viewerOwnership: {
    isLoggedIn: boolean;
    quantity: number;
    obtainedAtIso: string | null;
  };
}

const RARITY_BADGE_STYLE: Record<RarityValue, string> = {
  R: "border-sky-400/50 bg-sky-500/20 text-sky-200",
  SR: "border-purple-400/50 bg-purple-500/20 text-purple-200",
  SSR: "border-amber-400/50 bg-amber-500/20 text-amber-200",
  UR: "border-rose-400/60 bg-gradient-to-r from-rose-500/30 via-amber-400/30 to-cyan-400/30 text-white",
};

interface CardDetailViewProps {
  card: CardDetailData;
}

export function CardDetailView({ card }: CardDetailViewProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const hasRateUp = card.activeBanners.some((b) => b.isRateUp);
  const ownershipPct =
    card.totalUsers > 0
      ? Math.min(100, Math.round((card.ownerCount / card.totalUsers) * 100))
      : 0;

  return (
    <div className="space-y-8">
      {/* Main Hero: Interactive Card + Character Wiki Panel */}
      <section className="grid gap-8 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900/95 to-indigo-950/75 p-4 shadow-2xl sm:p-8 lg:grid-cols-[340px_1fr] lg:items-start">
        <div className="flex flex-col items-center gap-3">
          <div className="w-[min(82vw,310px)]">
            <HoloCard
              name={card.name}
              series={card.series}
              rarity={card.rarity}
              imageUrl={card.imageUrl}
              description={card.description}
              isRateUp={hasRateUp}
              quantity={
                card.viewerOwnership.quantity > 0
                  ? card.viewerOwnership.quantity
                  : undefined
              }
              variant="preview"
              interactive={true}
              flippable={true}
              isFlipped={isFlipped}
              onFlipChange={setIsFlipped}
            />
          </div>
          <p className="text-center text-xs text-slate-400">
            Geser kartu untuk tilt 3D · Ketuk untuk balik kartu
          </p>
          <button
            type="button"
            onClick={() => {
              soundManager.playFlip();
              setIsFlipped((prev) => !prev);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <RotateCw className="h-3.5 w-3.5 text-sky-400" />
            Balik Kartu
          </button>
        </div>

        <div className="min-w-0 space-y-5">
          {/* Badges & Heading */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-extrabold tracking-wider ${RARITY_BADGE_STYLE[card.rarity]}`}
              >
                {card.rarity}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${
                  card.isLimited
                    ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                    : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                }`}
              >
                {card.isLimited ? "Kartu Terbatas (Limited)" : "Kartu Permanen"}
              </span>
              {hasRateUp && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200">
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                  Rate Up Aktif
                </span>
              )}
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {card.name}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300">
              <BookOpen className="h-4 w-4" />
              {card.series}
            </p>
          </div>

          {/* Character Description (Bahasa Indonesia dari Seed/DB) */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Profil Karakter
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {card.description?.trim() ||
                `Karakter ${card.name} dari seri ${card.series} dengan tingkat kelangkaan ${card.rarity}.`}
            </p>
          </div>

          {/* Ownership Status & Privacy-Safe Collector Stats */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            {/* Ownership Card */}
            <div
              data-testid="card-detail-ownership"
              className="rounded-2xl border border-white/10 bg-slate-950/60 p-4"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Status Kepemilikan Anda
              </p>
              {!card.viewerOwnership.isLoggedIn ? (
                <div className="mt-2 space-y-2.5">
                  <p className="text-xs text-slate-300">
                    Masuk untuk melihat apakah kartu ini sudah ada di koleksi
                    Anda.
                  </p>
                  <Link
                    href="/login"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-3.5 py-1.5 text-xs font-bold text-indigo-100 transition hover:bg-indigo-500/30"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Masuk ke Akun
                  </Link>
                </div>
              ) : card.viewerOwnership.quantity > 0 ? (
                <div className="mt-2 space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-base font-extrabold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Dimiliki x{card.viewerOwnership.quantity}
                  </p>
                  {card.viewerOwnership.obtainedAtIso && (
                    <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Diperoleh:{" "}
                      {formatWibDateTimeLabel(
                        card.viewerOwnership.obtainedAtIso
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-2 space-y-1">
                  <p className="text-base font-extrabold text-slate-300">
                    Belum Dimiliki
                  </p>
                  <p className="text-xs text-slate-400">
                    Lakukan summon pada banner aktif untuk mengoleksi kartu ini.
                  </p>
                </div>
              )}
            </div>

            {/* Privacy-safe Collector Stats */}
            <div
              data-testid="card-detail-stats"
              className="rounded-2xl border border-white/10 bg-slate-950/60 p-4"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Statistik Kolektor
              </p>
              <p className="mt-2 inline-flex items-center gap-2 text-lg font-extrabold text-white">
                <Users className="h-4 w-4 text-amber-300" />
                {card.ownerCount.toLocaleString("id-ID")} Kolektor
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Dimiliki oleh sekitar{" "}
                <strong className="text-amber-200">{ownershipPct}%</strong> dari
                total kolektor terdaftar.
              </p>
            </div>
          </div>

          {/* Active Banners Where This Card Appears */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Banner Aktif ({card.activeBanners.length})
              </h2>
              <Link
                href="/gacha"
                className="inline-flex min-h-[44px] items-center gap-1 text-xs font-bold text-rose-300 transition hover:text-rose-200 sm:min-h-[36px]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Buka Halaman Gacha
              </Link>
            </div>
            {card.activeBanners.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                Kartu ini sedang tidak tersedia pada banner aktif saat ini.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {card.activeBanners.map((banner) => (
                  <Link
                    key={banner.id}
                    href="/gacha"
                    className={`inline-flex min-h-[44px] max-w-full flex-wrap items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:min-h-[38px] ${
                      banner.isRateUp
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25"
                        : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <span className="min-w-0 break-words">{banner.title}</span>
                    {banner.isRateUp && (
                      <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                        RATE UP
                      </span>
                    )}
                    {banner.isEvent && (
                      <span className="shrink-0 rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                        EVENT
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Related Cards from the Same Series */}
      {card.relatedCards.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
              Kartu Lain dari {card.series}
            </h2>
            <Link
              href="/inventory"
              className="inline-flex min-h-[44px] items-center text-xs font-semibold text-indigo-300 transition hover:text-indigo-200 sm:min-h-[36px]"
            >
              Lihat Semua di Katalog →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
            {card.relatedCards.map((rel) => (
              <Link
                key={rel.id}
                href={`/cards/${rel.id}`}
                className="group block rounded-2xl transition hover:-translate-y-0.5"
              >
                <HoloCard
                  name={rel.name}
                  series={rel.series}
                  rarity={rel.rarity}
                  imageUrl={rel.imageUrl}
                  description={rel.description}
                  variant="grid"
                  interactive={false}
                />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
