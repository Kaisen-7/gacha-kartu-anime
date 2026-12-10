"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  Filter,
  Layers,
  Repeat2,
  Sparkles,
} from "lucide-react";
import type { RarityValue } from "@/lib/gacha-rates";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { HoloCard } from "./HoloCard";

export interface InventoryItem {
  id: string;
  cardId: string;
  quantity: number;
  obtainedAt: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  isLimited: boolean;
}

export interface CatalogCard {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  isLimited: boolean;
}

interface InventoryGridProps {
  items: InventoryItem[];
  catalog: CatalogCard[];
  ownedQuantities: Record<string, number>;
  totalCatalogCards: number;
}

type InventoryViewMode = "owned" | "catalog";
type SortOption = "rarity" | "newest" | "name" | "quantity";

const RARITY_RANK: Record<RarityValue, number> = {
  UR: 4,
  SSR: 3,
  SR: 2,
  R: 1,
};

const RARITY_FILTERS: Array<"ALL" | RarityValue> = [
  "ALL",
  "UR",
  "SSR",
  "SR",
  "R",
];

export function InventoryGrid({
  items,
  catalog,
  ownedQuantities,
  totalCatalogCards,
}: InventoryGridProps) {
  const [viewOverride, setViewOverride] = useState<{
    base: InventoryItem[];
    value: InventoryViewMode;
  }>({ base: items, value: "owned" });
  const [rarityOverride, setRarityOverride] = useState<{
    base: InventoryItem[];
    value: "ALL" | RarityValue;
  }>({ base: items, value: "ALL" });
  const [seriesOverride, setSeriesOverride] = useState<{
    base: InventoryItem[];
    value: string;
  }>({ base: items, value: "ALL" });
  const [sortOverride, setSortOverride] = useState<{
    base: InventoryItem[];
    value: SortOption;
  }>({ base: items, value: "rarity" });
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);

  const view = viewOverride.base === items ? viewOverride.value : "owned";
  const rarityFilter =
    rarityOverride.base === items ? rarityOverride.value : "ALL";
  const seriesFilter =
    seriesOverride.base === items ? seriesOverride.value : "ALL";
  const sortBy = sortOverride.base === items ? sortOverride.value : "rarity";

  function setView(next: InventoryViewMode) {
    setViewOverride({ base: items, value: next });
  }
  function setRarityFilter(next: "ALL" | RarityValue) {
    setRarityOverride({ base: items, value: next });
  }
  function setSeriesFilter(next: string) {
    setSeriesOverride({ base: items, value: next });
  }
  function setSortBy(next: SortOption) {
    setSortOverride({ base: items, value: next });
  }

  const obtainedAtByCardId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of items) {
      map[item.cardId] = item.obtainedAt;
    }
    return map;
  }, [items]);

  const seriesOptions = useMemo(() => {
    const source = catalog.length > 0 ? catalog : items;
    const unique = Array.from(new Set(source.map((entry) => entry.series)));
    return unique.sort((a, b) => a.localeCompare(b, "id-ID"));
  }, [catalog, items]);

  const seriesProgress = useMemo(() => {
    const counts = new Map<
      string,
      { series: string; owned: number; total: number }
    >();
    const source = catalog.length > 0 ? catalog : items;
    for (const card of source) {
      const cardId =
        "cardId" in card ? (card as InventoryItem).cardId : card.id;
      const prev = counts.get(card.series) ?? {
        series: card.series,
        owned: 0,
        total: 0,
      };
      prev.total += 1;
      if ((ownedQuantities[cardId] ?? 0) > 0) {
        prev.owned += 1;
      }
      counts.set(card.series, prev);
    }
    return Array.from(counts.values()).sort((a, b) =>
      a.series.localeCompare(b.series, "id-ID")
    );
  }, [catalog, items, ownedQuantities]);

  const filteredItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (rarityFilter !== "ALL" && item.rarity !== rarityFilter) {
        return false;
      }
      if (seriesFilter !== "ALL" && item.series !== seriesFilter) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "newest") {
        return b.obtainedAt.localeCompare(a.obtainedAt);
      }
      if (sortBy === "name") {
        return a.name.localeCompare(b.name, "id-ID");
      }
      if (sortBy === "quantity") {
        if (b.quantity !== a.quantity) return b.quantity - a.quantity;
        return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
      }
      const rarityDiff = RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
      if (rarityDiff !== 0) return rarityDiff;
      return a.name.localeCompare(b.name, "id-ID");
    });
  }, [items, rarityFilter, seriesFilter, sortBy]);

  const filteredCatalog = useMemo(() => {
    const filtered = catalog.filter((card) => {
      if (rarityFilter !== "ALL" && card.rarity !== rarityFilter) {
        return false;
      }
      if (seriesFilter !== "ALL" && card.series !== seriesFilter) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const qtyA = ownedQuantities[a.id] ?? 0;
      const qtyB = ownedQuantities[b.id] ?? 0;
      if (sortBy === "newest") {
        const dtA = obtainedAtByCardId[a.id] ?? "";
        const dtB = obtainedAtByCardId[b.id] ?? "";
        if (dtA !== dtB) return dtB.localeCompare(dtA);
        return a.name.localeCompare(b.name, "id-ID");
      }
      if (sortBy === "name") {
        return a.name.localeCompare(b.name, "id-ID");
      }
      if (sortBy === "quantity") {
        if (qtyB !== qtyA) return qtyB - qtyA;
        return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
      }
      const rarityDiff = RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
      if (rarityDiff !== 0) return rarityDiff;
      return a.name.localeCompare(b.name, "id-ID");
    });
  }, [catalog, rarityFilter, seriesFilter, sortBy, ownedQuantities, obtainedAtByCardId]);

  const totalCopies = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  const catalogTarget = Math.max(
    catalog.length,
    totalCatalogCards,
    items.length,
    1
  );
  const progressPct = Math.min(
    100,
    Math.round((items.length / catalogTarget) * 100)
  );
  const displayedCount =
    view === "catalog" ? filteredCatalog.length : filteredItems.length;

  return (
    <div className="space-y-5">
      {/* View Mode Toggle: Koleksiku vs Katalog */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setView("owned")}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
            view === "owned"
              ? "bg-white text-slate-950 shadow-lg"
              : "border border-white/15 bg-slate-900/75 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Layers className="h-4 w-4" />
          Koleksiku ({items.length})
        </button>

        {catalog.length > 0 && (
          <button
            type="button"
            onClick={() => setView("catalog")}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              view === "catalog"
                ? "bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 text-white shadow-lg"
                : "border border-white/15 bg-slate-900/75 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Katalog ({catalogTarget})
          </button>
        )}
      </div>

      {/* Collection Progress & Duplicate Conversion Info */}
      <div className="grid gap-4 rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>Progres Katalog Koleksi</span>
            <span className="font-extrabold text-white">
              {items.length} / {catalogTarget} Kartu Unik ({progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Total perolehan tercatat: {totalCopies.toLocaleString("id-ID")} kartu ·
            Ketuk kartu untuk preview 3D, balik detail, atau bagikan UR/SSR.
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-xs text-amber-100">
          <Repeat2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p className="leading-relaxed">
            Salinan ke-2 dst. (duplikat) tetap menambah histori{" "}
            <strong className="text-amber-300">xN</strong> dan otomatis
            dikonversi menjadi <strong>Bonus Pull</strong> saat summon.
          </p>
        </div>
      </div>

      {/* Collapsible Series Progress */}
      {seriesProgress.length > 0 && (
        <details className="group rounded-2xl border border-white/10 bg-slate-900/75">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-slate-200 hover:bg-white/5 sm:text-sm">
            <span>Progres per Seri ({seriesProgress.length} Seri)</span>
            <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
          </summary>
          <div className="grid gap-2.5 border-t border-white/10 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {seriesProgress.map((sp) => {
              const pct =
                sp.total > 0 ? Math.round((sp.owned / sp.total) * 100) : 0;
              return (
                <div
                  key={sp.series}
                  className="rounded-xl border border-white/10 bg-slate-950/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-white">
                      {sp.series}
                    </span>
                    <span className="shrink-0 font-bold text-amber-300">
                      {sp.owned} / {sp.total}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </details>
      )}

      {items.length === 0 && view === "owned" ? (
        <div className="mx-auto flex max-w-lg flex-col items-center rounded-3xl border border-white/10 bg-slate-900/70 p-10 text-center shadow-xl">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-slate-400">
            <Layers className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-white">
            Koleksi Kartu Masih Kosong
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Anda belum memiliki kartu apa pun. Mulai lakukan summon di halaman
            Gacha untuk mengoleksi {totalCatalogCards} karakter anime HD!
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
        <>
          {/* Filters & Sort */}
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
                  onClick={() => setRarityFilter(rarity)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    rarityFilter === rarity
                      ? "bg-white text-slate-950 shadow"
                      : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {rarity === "ALL" ? "Semua" : rarity}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span className="font-semibold text-slate-400">Seri:</span>
                <select
                  value={seriesFilter}
                  onChange={(e) => setSeriesFilter(e.target.value)}
                  className="min-h-[36px] max-w-[190px] rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
                >
                  <option value="ALL">Semua Seri</option>
                  {seriesOptions.map((series) => (
                    <option key={series} value={series}>
                      {series}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-400">
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  Urut:
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="min-h-[36px] rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
                >
                  <option value="rarity">Rarity (UR → R)</option>
                  <option value="newest">Terbaru</option>
                  <option value="name">Nama A–Z</option>
                  <option value="quantity">Jumlah Terbanyak</option>
                </select>
              </label>

              <span className="text-xs text-slate-400">
                Menampilkan {displayedCount} kartu
              </span>
            </div>
          </div>

          {displayedCount === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
              Tidak ada kartu yang cocok dengan filter yang dipilih.
            </div>
          ) : view === "catalog" ? (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {filteredCatalog.map((card) => {
                const qty = ownedQuantities[card.id] ?? 0;
                const isOwned = qty > 0;
                return (
                  <div key={card.id} className="relative">
                    <div className={isOwned ? "" : "grayscale opacity-50"}>
                      <HoloCard
                        name={card.name}
                        series={card.series}
                        rarity={card.rarity}
                        imageUrl={card.imageUrl}
                        description={card.description}
                        quantity={isOwned ? qty : undefined}
                        variant="grid"
                        interactive={false}
                        onSelect={() =>
                          setPreviewCard({
                            name: card.name,
                            series: card.series,
                            rarity: card.rarity,
                            imageUrl: card.imageUrl,
                            description: card.description,
                            quantity: isOwned ? qty : undefined,
                          })
                        }
                      />
                    </div>
                    {!isOwned && (
                      <span className="pointer-events-none absolute right-2.5 top-2.5 z-10 rounded-md border border-slate-500/50 bg-slate-950/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 shadow">
                        Belum Dimiliki
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {filteredItems.map((item) => (
                <HoloCard
                  key={item.id}
                  name={item.name}
                  series={item.series}
                  rarity={item.rarity}
                  imageUrl={item.imageUrl}
                  description={item.description}
                  quantity={item.quantity}
                  variant="grid"
                  interactive={false}
                  onSelect={() =>
                    setPreviewCard({
                      name: item.name,
                      series: item.series,
                      rarity: item.rarity,
                      imageUrl: item.imageUrl,
                      description: item.description,
                      quantity: item.quantity,
                    })
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}
