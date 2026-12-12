"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  History,
  Sparkles,
} from "lucide-react";
import type { RarityValue } from "@/lib/gacha-rates";
import type { LuckStatsResult } from "@/lib/luck-stats";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { LuckMeterPanel } from "./LuckMeterPanel";

export interface PullHistoryEntryDTO {
  id: string;
  createdAtIso: string;
  bannerId: string;
  bannerTitle: string;
  card: {
    id: string;
    name: string;
    series: string;
    rarity: RarityValue;
    imageUrl: string;
    description: string | null;
  };
}

export interface PullHistoryListProps {
  entries: PullHistoryEntryDTO[];
  banners: Array<{ id: string; title: string }>;
  stats: {
    totalPulls: number;
    urCount: number;
    ssrCount: number;
    srCount: number;
    uniqueCards: number;
  };
  luckStats?: LuckStatsResult;
  totalCatalogCards: number;
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  activeFilters: {
    rarity: string;
    bannerId: string;
  };
}

const RARITY_FILTERS: Array<"ALL" | RarityValue> = [
  "ALL",
  "UR",
  "SSR",
  "SR",
  "R",
];

const RARITY_BADGE_CLASSES: Record<RarityValue, string> = {
  UR: "bg-gradient-to-r from-rose-500 via-amber-300 to-cyan-400 text-slate-950",
  SSR: "bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950",
  SR: "bg-purple-600 text-white",
  R: "bg-sky-600 text-white",
};

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatWibTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${WIB_DATE_FORMATTER.format(d)} WIB`;
}

export function PullHistoryList({
  entries,
  banners,
  stats,
  luckStats,
  totalCatalogCards,
  pagination,
  activeFilters,
}: PullHistoryListProps) {
  const router = useRouter();
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);

  const rCount = Math.max(
    0,
    stats.totalPulls - stats.urCount - stats.ssrCount - stats.srCount
  );
  const distribution = [
    {
      rarity: "UR" as const,
      count: stats.urCount,
      barClass: "bg-gradient-to-r from-rose-500 to-amber-400",
      textClass: "text-rose-300",
    },
    {
      rarity: "SSR" as const,
      count: stats.ssrCount,
      barClass: "bg-amber-400",
      textClass: "text-amber-300",
    },
    {
      rarity: "SR" as const,
      count: stats.srCount,
      barClass: "bg-purple-500",
      textClass: "text-purple-300",
    },
    {
      rarity: "R" as const,
      count: rCount,
      barClass: "bg-sky-500",
      textClass: "text-sky-300",
    },
  ].map((row) => ({
    ...row,
    pct:
      stats.totalPulls > 0
        ? Math.round((row.count / stats.totalPulls) * 1000) / 10
        : 0,
  }));

  function buildUrl(nextRarity: string, nextBanner: string, nextPage: number) {
    const params = new URLSearchParams();
    if (nextRarity && nextRarity !== "ALL") {
      params.set("rarity", nextRarity);
    }
    if (nextBanner && nextBanner !== "ALL") {
      params.set("banner", nextBanner);
    }
    if (nextPage > 1) {
      params.set("page", String(nextPage));
    }
    const qs = params.toString();
    return qs ? `/history?${qs}` : "/history";
  }

  function applyFilters(nextRarity: string, nextBanner: string, nextPage = 1) {
    router.push(buildUrl(nextRarity, nextBanner, nextPage));
  }

  return (
    <div className="space-y-6">
      {/* Stats Summary */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 sm:gap-4 sm:text-sm">
          <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-3.5 sm:p-4">
            <p className="font-semibold text-slate-400">Total Pull</p>
            <p className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
              {stats.totalPulls.toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3.5 sm:p-4">
            <p className="font-semibold text-rose-300">Perolehan UR</p>
            <p className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
              {stats.urCount.toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 sm:p-4">
            <p className="font-semibold text-amber-300">Perolehan SSR</p>
            <p className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
              {stats.ssrCount.toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-2xl border border-purple-400/30 bg-purple-500/10 p-3.5 sm:p-4">
            <p className="font-semibold text-purple-300">Perolehan SR</p>
            <p className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
              {stats.srCount.toLocaleString("id-ID")}
            </p>
          </div>
        </div>

        {/* Rarity Distribution & Unique Cards */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-slate-400">
              Distribusi Rarity
            </span>
            <span className="text-slate-300">
              Kartu unik pernah diperoleh:{" "}
              <strong className="text-white">
                {stats.uniqueCards} / {totalCatalogCards}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {distribution.map((d) => (
              <div key={d.rarity} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-bold ${d.textClass}`}>{d.rarity}</span>
                  <span className="text-slate-300">
                    {d.pct}% ({d.count.toLocaleString("id-ID")})
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${d.barClass}`}
                    style={{ width: `${Math.min(100, d.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Personal Luck Meter & Analytics */}
      {luckStats && <LuckMeterPanel stats={luckStats} />}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Filter className="h-3.5 w-3.5" />
            Rarity:
          </span>
          {RARITY_FILTERS.map((rarity) => (
            <button
              key={rarity}
              type="button"
              onClick={() => applyFilters(rarity, activeFilters.bannerId, 1)}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-bold transition sm:min-h-[36px] ${
                activeFilters.rarity === rarity
                  ? "bg-white text-slate-950 shadow"
                  : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {rarity === "ALL" ? "Semua" : rarity}
            </button>
          ))}
        </div>

        <label className="flex w-full min-w-0 items-center gap-2 text-xs text-slate-300 sm:w-auto">
          <span className="shrink-0 font-semibold text-slate-400">Banner:</span>
          <select
            value={activeFilters.bannerId}
            onChange={(e) =>
              applyFilters(activeFilters.rarity, e.target.value, 1)
            }
            className="min-h-[44px] w-full min-w-0 max-w-full flex-1 rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none sm:min-h-[36px] sm:w-auto"
          >
            <option value="ALL">Semua Banner</option>
            {banners.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Entries */}
      {entries.length === 0 ? (
        <div className="mx-auto flex max-w-lg flex-col items-center rounded-3xl border border-white/10 bg-slate-900/70 p-10 text-center shadow-xl">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-slate-400">
            <History className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-white">
            {stats.totalPulls === 0
              ? "Belum Ada Riwayat Pull"
              : "Tidak Ada Riwayat yang Cocok"}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {stats.totalPulls === 0
              ? "Mulai lakukan summon di halaman Gacha agar setiap perolehan kartu Anda tercatat di sini."
              : "Coba ubah filter Rarity atau Banner untuk melihat entri lainnya."}
          </p>
          <Link
            href="/gacha"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
          >
            <Sparkles className="h-4 w-4" />
            Pergi ke Halaman Gacha
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() =>
                setPreviewCard({
                  name: entry.card.name,
                  series: entry.card.series,
                  rarity: entry.card.rarity,
                  imageUrl: entry.card.imageUrl,
                  description: entry.card.description,
                })
              }
              className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-3 text-left transition hover:border-white/25 hover:bg-slate-900 sm:gap-4 sm:p-3.5"
            >
              <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-slate-800">
                <Image
                  src={entry.card.imageUrl}
                  alt={entry.card.name}
                  fill
                  sizes="44px"
                  className="object-cover object-top"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider ${
                      RARITY_BADGE_CLASSES[entry.card.rarity]
                    }`}
                  >
                    {entry.card.rarity}
                  </span>
                  <p className="truncate text-sm font-bold text-white">
                    {entry.card.name}
                  </p>
                </div>

                <p className="mt-0.5 truncate text-xs text-slate-300">
                  {entry.card.series} ·{" "}
                  <span className="text-slate-400">{entry.bannerTitle}</span>
                </p>

                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Clock className="h-3 w-3" />
                  {formatWibTimestamp(entry.createdAtIso)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-slate-900/75 p-3">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() =>
              applyFilters(
                activeFilters.rarity,
                activeFilters.bannerId,
                pagination.page - 1
              )
            }
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial"
          >
            <ChevronLeft className="h-4 w-4" />
            Sebelumnya
          </button>

          <span className="order-first w-full text-center text-xs font-semibold text-slate-300 sm:order-none sm:w-auto">
            Halaman {pagination.page} / {pagination.totalPages} (
            {pagination.totalItems.toLocaleString("id-ID")} entri)
          </span>

          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() =>
              applyFilters(
                activeFilters.rarity,
                activeFilters.bannerId,
                pagination.page + 1
              )
            }
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial"
          >
            Berikutnya
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}
