"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Filter, Layers, Repeat2, Sparkles } from "lucide-react";
import type { RarityValue } from "@/lib/gacha-rates";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { HoloCard } from "./HoloCard";

export interface InventoryItem {
  id: string;
  cardId: string;
  quantity: number;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  isLimited: boolean;
}

interface InventoryGridProps {
  items: InventoryItem[];
  totalCatalogCards: number;
}

const RARITY_FILTERS: Array<"ALL" | RarityValue> = [
  "ALL",
  "UR",
  "SSR",
  "SR",
  "R",
];

export function InventoryGrid({
  items,
  totalCatalogCards,
}: InventoryGridProps) {
  const [rarityFilter, setRarityFilter] = useState<"ALL" | RarityValue>("ALL");
  const [seriesFilter, setSeriesFilter] = useState<string>("ALL");
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);

  const seriesOptions = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.series)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (rarityFilter !== "ALL" && item.rarity !== rarityFilter) {
        return false;
      }
      if (seriesFilter !== "ALL" && item.series !== seriesFilter) {
        return false;
      }
      return true;
    });
  }, [items, rarityFilter, seriesFilter]);

  const totalCopies = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  const catalogTarget = Math.max(totalCatalogCards, items.length, 1);
  const progressPct = Math.min(
    100,
    Math.round((items.length / catalogTarget) * 100)
  );

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center rounded-3xl border border-white/10 bg-slate-900/70 p-10 text-center shadow-xl">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-slate-400">
          <Layers className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-white">
          Koleksi Kartu Masih Kosong
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Anda belum memiliki kartu apa pun. Mulai lakukan summon di halaman
          Gacha untuk mengoleksi 40 karakter anime HD!
        </p>
        <Link
          href="/gacha"
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
        >
          <Sparkles className="h-4 w-4" />
          Pergi ke Halaman Gacha
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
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
              className="min-h-[36px] rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="ALL">Semua Seri</option>
              {seriesOptions.map((series) => (
                <option key={series} value={series}>
                  {series}
                </option>
              ))}
            </select>
          </label>

          <span className="text-xs text-slate-400">
            Menampilkan {filteredItems.length} kartu
          </span>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
          Tidak ada kartu yang cocok dengan filter yang dipilih.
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

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}
