"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Filter,
  Gift,
  Globe,
  Layers,
  Lock,
  Pin,
  Repeat2,
  Save,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  updateProfileShowcase,
  type ProfileShowcaseSettings,
} from "@/actions/profile";
import { claimSeriesSetReward } from "@/actions/series-sets";
import type { RarityValue } from "@/lib/gacha-rates";
import type { EvaluatedSeriesSet } from "@/lib/series-sets";
import { soundManager } from "@/lib/sound";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { HoloCard } from "./HoloCard";

const MAX_SHOWCASE_CARDS = 6;
const MAX_PROFILE_BIO_LENGTH = 160;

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
  profileSettings?: ProfileShowcaseSettings;
  seriesSets?: EvaluatedSeriesSet[];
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
  profileSettings,
  seriesSets: initialSeriesSets,
}: InventoryGridProps) {
  const router = useRouter();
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
  const [searchOverride, setSearchOverride] = useState<{
    base: InventoryItem[];
    value: string;
  }>({ base: items, value: "" });
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);

  const [showcaseOverride, setShowcaseOverride] = useState<{
    base: ProfileShowcaseSettings | undefined;
    isPublic: boolean;
    cardIds: string[];
    bio: string;
  }>({
    base: profileSettings,
    isPublic: profileSettings?.isProfilePublic ?? false,
    cardIds: profileSettings?.showcaseCardIds ?? [],
    bio: profileSettings?.profileBio ?? "",
  });
  const [isSavingShowcase, setIsSavingShowcase] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showcaseFeedback, setShowcaseFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [seriesSetsOverride, setSeriesSetsOverride] = useState<{
    base: EvaluatedSeriesSet[] | undefined;
    value: EvaluatedSeriesSet[];
  }>({
    base: initialSeriesSets,
    value: initialSeriesSets ?? [],
  });
  const [claimingSeries, setClaimingSeries] = useState<string | null>(null);
  const [seriesFeedback, setSeriesFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const effectiveSeriesSets =
    seriesSetsOverride.base === initialSeriesSets
      ? seriesSetsOverride.value
      : (initialSeriesSets ?? []);

  async function handleClaimSeriesSet(setItem: EvaluatedSeriesSet) {
    if (
      claimingSeries ||
      setItem.status !== "claimable" ||
      setItem.isUnavailable
    ) {
      return;
    }
    setSeriesFeedback(null);
    setClaimingSeries(setItem.seriesName);
    soundManager.playClick();

    try {
      const res = await claimSeriesSetReward(setItem.seriesName);
      if (!res.ok) {
        soundManager.playError();
        if (res.code === "UNAUTHORIZED") {
          router.push("/login?from=inventory");
          return;
        }
        setSeriesFeedback({ type: "error", text: res.error });
        if (res.code === "ALREADY_CLAIMED") {
          router.refresh();
        }
        return;
      }

      setSeriesSetsOverride({
        base: initialSeriesSets,
        value: effectiveSeriesSets.map((s) =>
          s.seriesName === res.seriesName ? { ...s, status: "claimed" } : s
        ),
      });
      setSeriesFeedback({
        type: "success",
        text: `Set seri "${res.seriesName}" diklaim! +${res.rewardPulls} Bonus Pull ditambahkan.`,
      });
      router.refresh();
    } catch {
      soundManager.playError();
      setSeriesFeedback({
        type: "error",
        text: "Gagal memproses klaim hadiah set seri. Silakan coba lagi.",
      });
    } finally {
      setClaimingSeries(null);
    }
  }

  const draftIsPublic =
    showcaseOverride.base === profileSettings
      ? showcaseOverride.isPublic
      : (profileSettings?.isProfilePublic ?? false);
  const draftShowcaseIds =
    showcaseOverride.base === profileSettings
      ? showcaseOverride.cardIds
      : (profileSettings?.showcaseCardIds ?? []);
  const draftBio =
    showcaseOverride.base === profileSettings
      ? showcaseOverride.bio
      : (profileSettings?.profileBio ?? "");

  function updateDraftShowcase(patch: {
    isPublic?: boolean;
    cardIds?: string[];
    bio?: string;
  }) {
    setShowcaseOverride({
      base: profileSettings,
      isPublic: patch.isPublic ?? draftIsPublic,
      cardIds: patch.cardIds ?? draftShowcaseIds,
      bio: patch.bio ?? draftBio,
    });
  }

  function togglePinCard(cardId: string) {
    soundManager.playClick();
    setShowcaseFeedback(null);
    if (draftShowcaseIds.includes(cardId)) {
      updateDraftShowcase({
        cardIds: draftShowcaseIds.filter((id) => id !== cardId),
      });
      return;
    }
    if (draftShowcaseIds.length >= MAX_SHOWCASE_CARDS) {
      soundManager.playError();
      setShowcaseFeedback({
        type: "error",
        text: `Maksimal ${MAX_SHOWCASE_CARDS} kartu dapat dipasang di showcase.`,
      });
      return;
    }
    updateDraftShowcase({
      cardIds: [...draftShowcaseIds, cardId],
    });
  }

  async function handleSaveShowcase() {
    if (!profileSettings || isSavingShowcase) return;
    setShowcaseFeedback(null);
    setIsSavingShowcase(true);
    soundManager.playClick();
    try {
      const res = await updateProfileShowcase({
        isProfilePublic: draftIsPublic,
        showcaseCardIds: draftShowcaseIds,
        profileBio: draftBio,
      });
      if (!res.ok) {
        soundManager.playError();
        setShowcaseFeedback({ type: "error", text: res.error });
        return;
      }
      updateDraftShowcase({
        isPublic: res.settings.isProfilePublic,
        cardIds: res.settings.showcaseCardIds,
        bio: res.settings.profileBio ?? "",
      });
      setShowcaseFeedback({
        type: "success",
        text: res.settings.isProfilePublic
          ? "Pengaturan showcase disimpan & Profil Publik aktif!"
          : "Pengaturan showcase disimpan (mode Privat).",
      });
      router.refresh();
    } catch {
      soundManager.playError();
      setShowcaseFeedback({
        type: "error",
        text: "Gagal menyimpan pengaturan profil publik.",
      });
    } finally {
      setIsSavingShowcase(false);
    }
  }

  async function handleCopyProfileLink() {
    if (!profileSettings || typeof window === "undefined") return;
    soundManager.playClick();
    const url = `${window.location.origin}/profile/${profileSettings.userId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setShowcaseFeedback({
        type: "error",
        text: `Salin tautan secara manual: /profile/${profileSettings.userId}`,
      });
    }
  }

  const itemByCardId = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of items) {
      map.set(item.cardId, item);
    }
    return map;
  }, [items]);

  const view = viewOverride.base === items ? viewOverride.value : "owned";
  const rarityFilter =
    rarityOverride.base === items ? rarityOverride.value : "ALL";
  const seriesFilter =
    seriesOverride.base === items ? seriesOverride.value : "ALL";
  const sortBy = sortOverride.base === items ? sortOverride.value : "rarity";
  const searchQuery =
    searchOverride.base === items ? searchOverride.value : "";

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
  function setSearchQuery(next: string) {
    setSearchOverride({ base: items, value: next });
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

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (rarityFilter !== "ALL" && item.rarity !== rarityFilter) {
        return false;
      }
      if (seriesFilter !== "ALL" && item.series !== seriesFilter) {
        return false;
      }
      if (
        normalizedSearch &&
        !item.name.toLowerCase().includes(normalizedSearch) &&
        !item.series.toLowerCase().includes(normalizedSearch)
      ) {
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
  }, [items, rarityFilter, seriesFilter, sortBy, normalizedSearch]);

  const filteredCatalog = useMemo(() => {
    const filtered = catalog.filter((card) => {
      if (rarityFilter !== "ALL" && card.rarity !== rarityFilter) {
        return false;
      }
      if (seriesFilter !== "ALL" && card.series !== seriesFilter) {
        return false;
      }
      if (
        normalizedSearch &&
        !card.name.toLowerCase().includes(normalizedSearch) &&
        !card.series.toLowerCase().includes(normalizedSearch)
      ) {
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
  }, [catalog, rarityFilter, seriesFilter, sortBy, ownedQuantities, obtainedAtByCardId, normalizedSearch]);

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
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold text-slate-300">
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

      {/* Collapsible Series Progress & Set Completion Rewards */}
      {(effectiveSeriesSets.length > 0 || seriesProgress.length > 0) && (() => {
        const hasEvaluatedSets = effectiveSeriesSets.length > 0;
        const claimableSetsCount = effectiveSeriesSets.filter(
          (s) => s.status === "claimable" && !s.isUnavailable
        ).length;
        const completedSetsCount = effectiveSeriesSets.filter(
          (s) =>
            s.status === "claimed" ||
            (s.status === "claimable" && !s.isUnavailable)
        ).length;
        const totalSeriesCount = hasEvaluatedSets
          ? effectiveSeriesSets.length
          : seriesProgress.length;

        return (
          <details
            open={claimableSetsCount > 0}
            className="group rounded-2xl border border-white/10 bg-slate-900/75"
          >
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-bold text-slate-200 hover:bg-white/5 sm:text-sm">
              <span className="flex flex-wrap items-center gap-2">
                <span>Progres per Seri ({totalSeriesCount} Seri)</span>
                {hasEvaluatedSets && completedSetsCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
                    <Award className="h-3 w-3" />
                    {completedSetsCount} Lengkap
                  </span>
                )}
                {claimableSetsCount > 0 && (
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                    {claimableSetsCount} Siap Klaim
                  </span>
                )}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
            </summary>

            <div className="space-y-3 border-t border-white/10 p-4">
              {seriesFeedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    seriesFeedback.type === "success"
                      ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-400/40 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  {seriesFeedback.text}
                </div>
              )}

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {hasEvaluatedSets
                  ? effectiveSeriesSets.map((sp) => {
                      const isClaimable =
                        sp.status === "claimable" && !sp.isUnavailable;
                      const isClaimed = sp.status === "claimed";
                      const isClaimingThis = claimingSeries === sp.seriesName;
                      const numerator = sp.isUnavailable
                        ? sp.ownedAllCount
                        : sp.ownedRequiredCount;
                      const denominator = sp.isUnavailable
                        ? sp.totalCatalogCount
                        : sp.requiredTotalCount;
                      const pct =
                        denominator > 0
                          ? Math.min(
                              100,
                              Math.round((numerator / denominator) * 100)
                            )
                          : 0;

                      return (
                        <div
                          key={sp.seriesName}
                          data-series-set={sp.seriesName}
                          className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 ${
                            isClaimable
                              ? "border-amber-400/55 bg-gradient-to-br from-amber-500/10 via-slate-950/75 to-slate-950/75"
                              : isClaimed
                                ? "border-emerald-400/30 bg-emerald-500/5"
                                : "border-white/10 bg-slate-950/60"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-semibold text-white">
                                {sp.seriesName}
                              </span>
                              <span className="shrink-0 font-bold text-amber-300">
                                {numerator} / {denominator}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isClaimed
                                    ? "bg-emerald-400"
                                    : isClaimable
                                      ? "bg-amber-400"
                                      : "bg-gradient-to-r from-amber-400 to-rose-500"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            {sp.isUnavailable ? (
                              <p className="mt-1.5 text-[10px] text-slate-400">
                                Edisi terbatas tidak aktif saat ini (belum dapat
                                diklaim)
                              </p>
                            ) : sp.excludedLimitedCount > 0 ? (
                              <p className="mt-1.5 text-[10px] text-slate-400">
                                {sp.excludedLimitedCount} kartu event arsip
                                dikecualikan dari syarat
                              </p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            {isClaimed ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Set Lengkap · Diklaim (+{sp.rewardPulls})
                              </span>
                            ) : isClaimable ? (
                              <>
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                  <Award className="h-3 w-3" />
                                  Set Lengkap
                                </span>
                                <button
                                  type="button"
                                  disabled={isClaimingThis}
                                  onClick={() => handleClaimSeriesSet(sp)}
                                  data-claim-series={sp.seriesName}
                                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-3 py-1.5 text-[11px] font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-60"
                                >
                                  <Gift className="h-3.5 w-3.5" />
                                  {isClaimingThis
                                    ? "Mengklaim..."
                                    : `Klaim +${sp.rewardPulls} Bonus Pull`}
                                </button>
                              </>
                            ) : sp.isUnavailable ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                <Lock className="h-3 w-3" />
                                Menunggu Event Aktif
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-400">
                                Hadiah Lengkap:{" "}
                                <strong className="text-amber-200">
                                  +{sp.rewardPulls} Bonus Pull
                                </strong>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  : seriesProgress.map((sp) => {
                      const pct =
                        sp.total > 0
                          ? Math.round((sp.owned / sp.total) * 100)
                          : 0;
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
            </div>
          </details>
        );
      })()}

      {/* Collapsible Public Profile & Showcase Settings */}
      {profileSettings && (
        <details className="group rounded-2xl border border-white/10 bg-slate-900/75">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-slate-200 hover:bg-white/5 sm:text-sm">
            <span className="flex items-center gap-2">
              {draftIsPublic ? (
                <Globe className="h-4 w-4 text-emerald-400" />
              ) : (
                <Lock className="h-4 w-4 text-amber-300" />
              )}
              <span>
                Profil Publik &amp; Showcase ({draftShowcaseIds.length}/
                {MAX_SHOWCASE_CARDS} kartu)
              </span>
            </span>
            <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
          </summary>

          <div className="space-y-4 border-t border-white/10 p-4 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={draftIsPublic}
                  onClick={() => {
                    soundManager.playClick();
                    updateDraftShowcase({ isPublic: !draftIsPublic });
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:min-h-[40px] ${
                    draftIsPublic
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/15 bg-slate-950/70 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {draftIsPublic ? (
                    <>
                      <Globe className="h-4 w-4 text-emerald-400" />
                      Profil Publik: Aktif
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 text-amber-300" />
                      Profil Publik: Privat
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyProfileLink}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 sm:min-h-[40px]"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Tautan Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-sky-300" />
                      Salin Tautan Profil
                    </>
                  )}
                </button>

                <Link
                  href={`/profile/${profileSettings.userId}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-white/10 sm:min-h-[40px]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka Showcase
                </Link>
              </div>

              <button
                type="button"
                disabled={isSavingShowcase}
                onClick={handleSaveShowcase}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-4 py-2 text-xs font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-60 sm:min-h-[40px] sm:w-auto"
              >
                <Save className="h-3.5 w-3.5" />
                {isSavingShowcase ? "Menyimpan..." : "Simpan Showcase"}
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-300">
                Bio Singkat Kolektor ({draftBio.length}/{MAX_PROFILE_BIO_LENGTH})
              </span>
              <input
                type="text"
                maxLength={MAX_PROFILE_BIO_LENGTH}
                value={draftBio}
                onChange={(e) => updateDraftShowcase({ bio: e.target.value })}
                placeholder="Tulis bio singkat kolektor (opsional, maks 160 karakter)..."
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950 px-3.5 py-2 text-base text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none sm:min-h-[40px] sm:text-sm"
              />
            </label>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">
                Kartu Terpasang di Showcase (klik ikon Pin pada kartu di tab
                Koleksiku):
              </p>
              {draftShowcaseIds.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/15 bg-slate-950/50 px-3 py-2.5 text-xs text-slate-400">
                  Belum ada kartu terpasang. Pilih hingga {MAX_SHOWCASE_CARDS}{" "}
                  kartu milik Anda dari daftar di bawah.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {draftShowcaseIds.map((cardId, idx) => {
                    const card = itemByCardId.get(cardId);
                    if (!card) return null;
                    return (
                      <div
                        key={cardId}
                        className="inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-100"
                      >
                        <span className="font-mono text-[10px] font-bold text-amber-300">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-white">
                          {card.name}
                        </span>
                        <span className="text-[10px] text-amber-300">
                          ({card.rarity})
                        </span>
                        <button
                          type="button"
                          onClick={() => togglePinCard(cardId)}
                          aria-label={`Lepas ${card.name} dari showcase`}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white sm:min-h-[28px] sm:min-w-[28px]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {showcaseFeedback && (
              <div
                role="status"
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  showcaseFeedback.type === "success"
                    ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                    : "border-rose-400/40 bg-rose-500/10 text-rose-200"
                }`}
              >
                {showcaseFeedback.text}
              </div>
            )}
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
          <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-4">
            {/* Search Input */}
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Cari kartu berdasarkan nama karakter atau seri"
                placeholder="Cari karakter atau seri..."
                data-testid="inventory-search-input"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950 py-2 pl-10 pr-12 text-base text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none sm:min-h-[40px] sm:pr-10 sm:text-sm"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Bersihkan pencarian"
                  data-testid="inventory-search-clear"
                  className="absolute right-0.5 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white sm:right-1.5 sm:h-8 sm:w-8 sm:min-h-0 sm:min-w-0"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Filter className="h-3.5 w-3.5" />
                Rarity:
              </span>
              {RARITY_FILTERS.map((rarity) => (
                <button
                  key={rarity}
                  type="button"
                  onClick={() => setRarityFilter(rarity)}
                  className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-bold transition sm:min-h-[36px] ${
                    rarityFilter === rarity
                      ? "bg-white text-slate-950 shadow"
                      : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {rarity === "ALL" ? "Semua" : rarity}
                </button>
              ))}
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
              <label className="flex min-w-0 items-center gap-2 text-xs text-slate-300 sm:flex-initial">
                <span className="shrink-0 font-semibold text-slate-400">
                  Seri:
                </span>
                <select
                  value={seriesFilter}
                  onChange={(e) => setSeriesFilter(e.target.value)}
                  className="min-h-[44px] w-full min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none sm:min-h-[36px] sm:max-w-[190px]"
                >
                  <option value="ALL">Semua Seri</option>
                  {seriesOptions.map((series) => (
                    <option key={series} value={series}>
                      {series}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex min-w-0 items-center gap-2 text-xs text-slate-300 sm:flex-initial">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-400">
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  Urut:
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="min-h-[44px] w-full min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none sm:min-h-[36px] sm:w-auto"
                >
                  <option value="rarity">Rarity (UR → R)</option>
                  <option value="newest">Terbaru</option>
                  <option value="name">Nama A–Z</option>
                  <option value="quantity">Jumlah Terbanyak</option>
                </select>
              </label>

              <span className="w-full text-xs text-slate-400 sm:w-auto">
                Menampilkan {displayedCount} kartu
              </span>
            </div>
            </div>
          </div>

          {displayedCount === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
              Tidak ada kartu yang cocok dengan pencarian atau filter yang dipilih.
            </div>
          ) : view === "catalog" ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {filteredCatalog.map((card) => {
                const qty = ownedQuantities[card.id] ?? 0;
                const isOwned = qty > 0;
                return (
                  <div key={card.id} className="relative flex flex-col gap-1.5">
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
                            id: card.id,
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
                    <Link
                      href={`/cards/${card.id}`}
                      onClick={() => soundManager.playClick()}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white sm:min-h-[36px] sm:px-2.5"
                    >
                      <BookOpen className="h-3 w-3 shrink-0 text-indigo-300" />
                      <span>Detail</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
              {filteredItems.map((item) => {
                const isPinned = draftShowcaseIds.includes(item.cardId);
                return (
                  <div key={item.id} className="flex flex-col gap-1.5">
                    <HoloCard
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
                          id: item.cardId,
                          name: item.name,
                          series: item.series,
                          rarity: item.rarity,
                          imageUrl: item.imageUrl,
                          description: item.description,
                          quantity: item.quantity,
                        })
                      }
                    />
                    <div className="flex items-center gap-1.5">
                      {profileSettings && (
                        <button
                          type="button"
                          onClick={() => togglePinCard(item.cardId)}
                          aria-label={
                            isPinned
                              ? `Lepas ${item.name} dari showcase`
                              : `Pasang ${item.name} ke showcase`
                          }
                          className={`inline-flex min-h-[40px] min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border px-1.5 py-1 text-[11px] font-bold transition sm:min-h-[36px] sm:px-2 ${
                            isPinned
                              ? "border-amber-300/60 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30"
                              : "border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white"
                          }`}
                        >
                          <Pin className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {isPinned ? "Showcase" : "Pin"}
                          </span>
                        </button>
                      )}
                      <Link
                        href={`/cards/${item.cardId}`}
                        onClick={() => soundManager.playClick()}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-white/10 bg-slate-900/80 px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white sm:min-h-[36px] sm:px-2.5 ${
                          profileSettings ? "shrink-0" : "w-full"
                        }`}
                      >
                        <BookOpen className="h-3 w-3 shrink-0 text-indigo-300" />
                        <span>Detail</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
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
