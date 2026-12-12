"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Award,
  Crown,
  Flame,
  Layers,
  Lock,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import {
  CardPreviewModal,
  type CardPreviewData,
} from "@/components/gacha/CardPreviewModal";
import { FollowButton } from "@/components/gacha/FollowButton";
import { HoloCard } from "@/components/gacha/HoloCard";
import type { RarityValue } from "@/lib/gacha-rates";
import type { CompletedSeriesBadge } from "@/lib/series-sets";

export interface ShowcaseCardDTO {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  quantity: number;
}

export interface PublicProfileData {
  id: string;
  displayName: string;
  image: string | null;
  isProfilePublic: boolean;
  profileBio: string | null;
  longestStreak: number;
  followerCount?: number;
  stats: {
    uniqueCards: number;
    totalCatalogCards: number;
    uniqueUr: number;
    uniqueSsr: number;
    totalCopies: number;
  };
  showcaseCards: ShowcaseCardDTO[];
  completedSeriesBadges?: CompletedSeriesBadge[];
}

export interface PublicProfileViewProps {
  profile: PublicProfileData;
  isOwner: boolean;
  canFollow?: boolean;
  initialIsFollowing?: boolean;
}

export function PublicProfileView({
  profile,
  isOwner,
  canFollow = false,
  initialIsFollowing = false,
}: PublicProfileViewProps) {
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);
  const [followerCount, setFollowerCount] = useState(
    profile.followerCount ?? 0
  );
  const initial = profile.displayName.trim().slice(0, 1).toUpperCase() || "K";
  const completedBadges = profile.completedSeriesBadges ?? [];

  return (
    <div className="space-y-6">
      {/* Collector Identity Header */}
      <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900/95 to-indigo-950/70 p-4 shadow-2xl sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 text-2xl font-extrabold text-white shadow-lg">
              <span>{initial}</span>
              {profile.image && (
                <Image
                  src={profile.image}
                  alt={profile.displayName}
                  fill
                  sizes="64px"
                  unoptimized
                  className="object-cover"
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {profile.displayName}
                </h1>
                {isOwner && !profile.isProfilePublic && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                    <Lock className="h-3 w-3" />
                    Privat (Hanya Anda)
                  </span>
                )}
                {profile.isProfilePublic && (
                  <span
                    data-testid="profile-follower-count"
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-200"
                  >
                    <Users className="h-3 w-3" />
                    {followerCount.toLocaleString("id-ID")} Pengikut
                  </span>
                )}
              </div>
              <p className="mt-1 break-words text-sm text-slate-300">
                {profile.profileBio ||
                  "Kolektor kartu anime di AnimeCard Gacha."}
              </p>
            </div>
          </div>

          {isOwner ? (
            <Link
              href="/inventory"
              className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Atur Showcase di Inventaris
            </Link>
          ) : canFollow && profile.isProfilePublic ? (
            <FollowButton
              targetUserId={profile.id}
              initialIsFollowing={initialIsFollowing}
              onStatusChange={({ followerCount: nextCount }) => {
                setFollowerCount(nextCount);
              }}
            />
          ) : null}
        </div>

        {/* Summary Stats */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
              <Layers className="h-4 w-4" />
              <span>Kartu Unik</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-white">
              {profile.stats.uniqueCards}
              <span className="text-xs font-medium text-slate-400">
                {" "}
                / {profile.stats.totalCatalogCards}
              </span>
            </p>
          </div>

          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
              <Crown className="h-4 w-4" />
              <span>UR Unik</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-white">
              {profile.stats.uniqueUr}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Star className="h-4 w-4" />
              <span>SSR Unik</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-white">
              {profile.stats.uniqueSsr}
            </p>
          </div>

          <div className="rounded-2xl border border-orange-400/30 bg-orange-500/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-300">
              <Flame className="h-4 w-4" />
              <span>Streak Terpanjang</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-white">
              {profile.longestStreak} Hari
            </p>
          </div>
        </div>
      </div>

      {/* Completed Series Set Badges */}
      {(completedBadges.length > 0 || isOwner) && (
        <section
          aria-label="Lencana Set Seri Lengkap"
          data-testid="profile-series-badges"
          className="rounded-3xl border border-white/10 bg-slate-900/70 p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-white sm:text-lg">
              <Award className="h-5 w-5 text-emerald-400" />
              Set Seri Lengkap
              <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-200">
                {completedBadges.length}
              </span>
            </h2>
            {isOwner && (
              <Link
                href="/inventory"
                className="text-xs font-semibold text-amber-300 underline decoration-amber-400/50 underline-offset-2 hover:text-amber-200"
              >
                Klaim hadiah set di Inventaris →
              </Link>
            )}
          </div>

          {completedBadges.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400 sm:text-sm">
              Belum ada set seri lengkap. Kumpulkan seluruh kartu dalam satu
              seri anime untuk mendapatkan lencana &amp; Bonus Pull!
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {completedBadges.map((badge) => (
                <span
                  key={badge.seriesName}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                    badge.tier >= 4
                      ? "border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-indigo-500/20 text-amber-100"
                      : badge.tier === 3
                        ? "border-indigo-400/40 bg-indigo-500/15 text-indigo-100"
                        : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                  }`}
                >
                  <Award className="h-3.5 w-3.5 shrink-0" />
                  <span>{badge.seriesName}</span>
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Showcase Grid */}
      <section aria-label="Kartu Showcase Favorit" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Sparkles className="h-5 w-5 text-amber-300" />
            Showcase Kartu Favorit ({profile.showcaseCards.length}/6)
          </h2>
        </div>

        {profile.showcaseCards.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
            {isOwner
              ? "Anda belum memasang kartu favorit. Buka halaman Inventaris untuk memilih hingga 6 kartu showcase."
              : "Kolektor ini belum memasang kartu di showcase."}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-6">
            {profile.showcaseCards.map((card) => (
              <HoloCard
                key={card.id}
                name={card.name}
                series={card.series}
                rarity={card.rarity}
                imageUrl={card.imageUrl}
                description={card.description}
                quantity={card.quantity}
                variant="grid"
                interactive={false}
                onSelect={() =>
                  setPreviewCard({
                    name: card.name,
                    series: card.series,
                    rarity: card.rarity,
                    imageUrl: card.imageUrl,
                    description: card.description,
                    quantity: card.quantity,
                  })
                }
              />
            ))}
          </div>
        )}
      </section>

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}
