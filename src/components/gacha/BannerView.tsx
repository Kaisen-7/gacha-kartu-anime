"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  ChevronDown,
  Flame,
  Gift,
  Info,
  Repeat2,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Ticket,
  X,
} from "lucide-react";
import {
  pullGacha,
  type PullConversionSummary,
  type PulledCardDTO,
} from "@/actions/gacha";
import {
  redeemBannerSpark,
  setBannerSparkTarget,
} from "@/actions/spark";
import {
  formatBannerRemainingTime,
  formatBannerStartDateWib,
  formatBannerStartsIn,
} from "@/lib/banner-schedule";
import type { DailyLimitSnapshot } from "@/lib/daily-limit";
import {
  DAILY_PULL_LIMIT,
  DUPE_CONVERSION_POINTS,
  DUPE_POINTS_PER_PULL,
  GACHA_RATES,
  HARD_PITY,
  SOFT_PITY_START,
  SPARK_THRESHOLD,
  STREAK_BONUS_PER_DAY,
  STREAK_MAX_BONUS_PULLS,
  evaluateSparkProgress,
  type RarityValue,
} from "@/lib/gacha-rates";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { DailyResetCountdown } from "./DailyResetCountdown";
import { HoloCard } from "./HoloCard";
import { SparkSelectorModal } from "./SparkSelectorModal";
import { SummonAnimation } from "./SummonAnimation";
import { soundManager } from "@/lib/sound";

export interface BannerCardItem {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
  isLimited: boolean;
  isRateUp: boolean;
}

export interface BannerItem {
  id: string;
  title: string;
  imageUrl: string;
  endDateIso?: string | null;
  nextRotationLabel?: string | null;
  cards: BannerCardItem[];
}

export interface UpcomingBannerItem {
  id: string;
  title: string;
  imageUrl: string;
  startDateIso: string;
  endDateIso: string | null;
  rateUpNames: string[];
}

export interface BannerPityState {
  pityCount: number;
  isGuaranteed: boolean;
  sparkTargetCardId: string | null;
  sparkPoints: number;
}

export interface BannerViewProps {
  banners: BannerItem[];
  upcomingBanners?: UpcomingBannerItem[];
  initialPityByBanner: Record<string, BannerPityState>;
  initialLimitState: DailyLimitSnapshot | null;
  isLoggedIn: boolean;
  dbOffline?: boolean;
  initialBannerId?: string;
}

const RARITY_GROUPS: RarityValue[] = ["UR", "SSR", "SR", "R"];

export function BannerView({
  banners,
  upcomingBanners = [],
  initialPityByBanner,
  initialLimitState,
  isLoggedIn,
  dbOffline = false,
  initialBannerId,
}: BannerViewProps) {
  const router = useRouter();

  const [selectedBannerId, setSelectedBannerId] = useState<string>(
    banners.some((b) => b.id === initialBannerId)
      ? (initialBannerId as string)
      : (banners[0]?.id ?? "")
  );
  const [limitOverride, setLimitOverride] = useState<{
    base: DailyLimitSnapshot | null;
    value: DailyLimitSnapshot | null;
  }>({
    base: initialLimitState,
    value: initialLimitState,
  });
  const [pityOverride, setPityOverride] = useState<{
    base: Record<string, BannerPityState>;
    value: Record<string, BannerPityState>;
  }>({
    base: initialPityByBanner,
    value: initialPityByBanner,
  });

  const limitState =
    limitOverride.base === initialLimitState
      ? limitOverride.value
      : initialLimitState;

  const pityByBanner =
    pityOverride.base === initialPityByBanner
      ? pityOverride.value
      : initialPityByBanner;

  const [isPulling, setIsPulling] = useState<boolean>(false);
  const [isSavingSpark, setIsSavingSpark] = useState<boolean>(false);
  const [isRedeemingSpark, setIsRedeemingSpark] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [showRatesModal, setShowRatesModal] = useState<boolean>(false);
  const [showSparkModal, setShowSparkModal] = useState<boolean>(false);
  const [cardSearch, setCardSearch] = useState<string>("");
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);
  const [nowDate, setNowDate] = useState<Date | null>(null);
  const [summonResult, setSummonResult] = useState<{
    cards: PulledCardDTO[];
    conversionSummary: PullConversionSummary;
    bannerTitle: string;
    pullBatchId: string;
    pulledAtIso: string;
  } | null>(null);

  useEffect(() => {
    const updateNow = () => setNowDate(new Date());
    const t = window.setTimeout(updateNow, 0);
    const interval = window.setInterval(updateNow, 60_000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(interval);
    };
  }, []);

  const activeBanner =
    banners.find((b) => b.id === selectedBannerId) ?? banners[0];

  if (!activeBanner) {
    return null;
  }

  const currentPity = pityByBanner[activeBanner.id] ?? {
    pityCount: 0,
    isGuaranteed: false,
    sparkTargetCardId: null,
    sparkPoints: 0,
  };

  const urCards = activeBanner.cards.filter((c) => c.rarity === "UR");
  const sparkTargetCard = currentPity.sparkTargetCardId
    ? urCards.find((c) => c.id === currentPity.sparkTargetCardId) ?? null
    : null;
  const sparkProgress = evaluateSparkProgress({
    sparkPoints: currentPity.sparkPoints,
    sparkTargetCardId: sparkTargetCard?.id ?? null,
  });

  const rateUpCards = activeBanner.cards.filter((c) => c.isRateUp);
  const featuredCard =
    rateUpCards[0] ??
    activeBanner.cards.find((c) => c.rarity === "UR") ??
    activeBanner.cards[0];

  const totalAvailable = limitState?.totalAvailable ?? 0;

  async function handlePull(count: 1 | 10) {
    setStatusMsg(null);
    if (!isLoggedIn) {
      soundManager.playClick();
      router.push("/login");
      return;
    }

    soundManager.playPull();
    setIsPulling(true);
    try {
      const res = await pullGacha(activeBanner.id, count);
      if (!res.ok) {
        soundManager.playError();
        if (res.code === "UNAUTHORIZED") {
          router.push("/login");
          return;
        }
        // Menangani RATE_LIMITED, DAILY_LIMIT_EXCEEDED, NOT_FOUND, dan error pull lainnya
        setStatusMsg({ type: "error", text: res.error });
        return;
      }

      setLimitOverride({
        base: initialLimitState,
        value: res.limitState,
      });

      setPityOverride({
        base: initialPityByBanner,
        value: {
          ...pityByBanner,
          [activeBanner.id]: {
            pityCount: res.pityCount,
            isGuaranteed: res.isGuaranteed,
            sparkPoints: res.sparkPoints,
            sparkTargetCardId: res.sparkTargetCardId,
          },
        },
      });

      if (res.streakSummary.incrementedToday) {
        setStatusMsg({
          type: "success",
          text: `Streak Hari ke-${res.streakSummary.currentStreak}! +${res.streakSummary.bonusPullsAwarded} Bonus Pull ditambahkan.`,
        });
      }

      setSummonResult({
        cards: res.cards,
        conversionSummary: res.conversionSummary,
        bannerTitle: activeBanner.title,
        pullBatchId: res.pullBatchId,
        pulledAtIso: res.pulledAtIso,
      });
      router.refresh();
    } catch {
      soundManager.playError();
      setStatusMsg({
        type: "error",
        text: "Gagal memproses pull. Coba lagi beberapa saat.",
      });
    } finally {
      setIsPulling(false);
    }
  }

  async function handleSelectSparkTarget(cardId: string) {
    setStatusMsg(null);
    if (!isLoggedIn) {
      soundManager.playClick();
      router.push("/login");
      return;
    }

    setIsSavingSpark(true);
    try {
      const res = await setBannerSparkTarget(activeBanner.id, cardId);
      if (!res.ok) {
        soundManager.playError();
        if (res.code === "UNAUTHORIZED") {
          router.push("/login");
          return;
        }
        setStatusMsg({ type: "error", text: res.error });
        return;
      }

      setPityOverride({
        base: initialPityByBanner,
        value: {
          ...pityByBanner,
          [activeBanner.id]: {
            pityCount: res.pityCount,
            isGuaranteed: res.isGuaranteed,
            sparkPoints: res.sparkPoints,
            sparkTargetCardId: res.sparkTargetCardId,
          },
        },
      });
      setShowSparkModal(false);
      setStatusMsg({
        type: "success",
        text: `Target Spark diperbarui ke ${res.targetCardName} (UR). Poin Spark tetap terjaga.`,
      });
      router.refresh();
    } catch {
      soundManager.playError();
      setStatusMsg({
        type: "error",
        text: "Gagal menyimpan target Spark. Coba lagi beberapa saat.",
      });
    } finally {
      setIsSavingSpark(false);
    }
  }

  async function handleRedeemSpark() {
    setStatusMsg(null);
    if (!isLoggedIn) {
      soundManager.playClick();
      router.push("/login");
      return;
    }

    if (!sparkTargetCard) {
      soundManager.playClick();
      setShowSparkModal(true);
      return;
    }

    soundManager.playPull();
    setIsRedeemingSpark(true);
    try {
      const res = await redeemBannerSpark(activeBanner.id);
      if (!res.ok) {
        soundManager.playError();
        if (res.code === "UNAUTHORIZED") {
          router.push("/login");
          return;
        }
        setStatusMsg({ type: "error", text: res.error });
        return;
      }

      setLimitOverride({
        base: initialLimitState,
        value: res.limitState,
      });

      setPityOverride({
        base: initialPityByBanner,
        value: {
          ...pityByBanner,
          [activeBanner.id]: {
            pityCount: res.pityCount,
            isGuaranteed: res.isGuaranteed,
            sparkPoints: res.sparkPoints,
            sparkTargetCardId: res.sparkTargetCardId,
          },
        },
      });

      setStatusMsg({
        type: "success",
        text: res.card.isDuplicate
          ? `Spark berhasil diklaim! ${res.card.name} (UR) dikonversi menjadi +${res.conversionSummary.gainedPulls} Bonus Pull.`
          : `Spark berhasil diklaim! ${res.card.name} (UR) masuk ke inventaris Anda.`,
      });

      setSummonResult({
        cards: [res.card],
        conversionSummary: res.conversionSummary,
        bannerTitle: `${activeBanner.title} · Spark`,
        pullBatchId: res.pullBatchId,
        pulledAtIso: res.pulledAtIso,
      });
      router.refresh();
    } catch {
      soundManager.playError();
      setStatusMsg({
        type: "error",
        text: "Gagal mengklaim Spark. Coba lagi beberapa saat.",
      });
    } finally {
      setIsRedeemingSpark(false);
    }
  }

  const dupeProgressPct = limitState
    ? Math.min(
        100,
        Math.round((limitState.dupePoints / limitState.pointsPerPull) * 100)
      )
    : 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8">
      {dbOffline && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 sm:text-sm"
        >
          <p className="min-w-0 flex-1 leading-relaxed">
            Koneksi ke server sedang sibuk. Menampilkan pratinjau banner
            sementara — silakan muat ulang beberapa saat lagi untuk melakukan
            summon.
          </p>
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              router.refresh();
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-amber-300/45 bg-amber-500/20 px-3.5 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* Multi-Banner Selector Tabs */}
      {banners.length > 1 && (
        <div
          role="tablist"
          aria-label="Pilih Banner Gacha"
          className="mb-5 flex snap-x gap-2.5 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4"
        >
          {banners.map((b) => {
            const isSelected = b.id === activeBanner.id;
            const bRateUps = b.cards
              .filter((c) => c.isRateUp)
              .map((c) => c.name);
            const isEvent = Boolean(b.endDateIso);
            const remainingText =
              b.endDateIso && nowDate
                ? formatBannerRemainingTime(b.endDateIso, nowDate)
                : null;
            return (
              <button
                key={b.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  soundManager.playClick();
                  setSelectedBannerId(b.id);
                  setStatusMsg(null);
                }}
                className={`flex w-[80vw] max-w-[300px] shrink-0 snap-start items-center gap-2.5 rounded-2xl border p-2.5 text-left transition sm:w-auto sm:max-w-none ${
                  isSelected
                    ? "border-rose-400/70 bg-gradient-to-r from-rose-500/20 via-amber-500/10 to-indigo-500/20 text-white shadow-lg"
                    : "border-white/10 bg-slate-900/70 text-slate-300 hover:bg-slate-800/80"
                }`}
              >
                <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-slate-950">
                  <Image
                    src={b.imageUrl}
                    alt={b.title}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  {isEvent && (
                    <span className="mb-1 inline-flex max-w-full truncate items-center rounded-full border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                      EVENT TERBATAS
                      {remainingText ? ` · ${remainingText}` : ""}
                    </span>
                  )}
                  <p className="truncate text-xs font-bold text-white sm:text-sm">
                    {b.title.split("—")[0]?.trim() ?? b.title}
                  </p>
                  <p className="truncate text-[11px] text-amber-300/90">
                    Rate Up:{" "}
                    {bRateUps.length > 0 ? bRateUps.join(", ") : "Standard"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Jadwal Event Berikutnya (Upcoming Rotation Strip) */}
      {upcomingBanners.length > 0 && (
        <section
          aria-label="Jadwal Event Berikutnya"
          data-testid="gacha-upcoming-strip"
          className="mb-5 rounded-2xl border border-indigo-400/25 bg-slate-900/75 p-3.5 sm:p-4"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-300">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>Jadwal Event Berikutnya</span>
            </div>
            <span className="text-[11px] text-slate-400">
              Aktif otomatis sesuai jadwal WIB
            </span>
          </div>
          <div
            className={`grid grid-cols-1 gap-2.5 ${
              upcomingBanners.length > 1 ? "sm:grid-cols-2" : ""
            }`}
          >
            {upcomingBanners.map((ub) => {
              const startsInLabel = nowDate
                ? formatBannerStartsIn(ub.startDateIso, nowDate)
                : null;
              const startDateWib = formatBannerStartDateWib(ub.startDateIso);
              return (
                <div
                  key={ub.id}
                  data-testid="gacha-upcoming-card"
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-200">
                        SEGERA HADIR
                      </span>
                      {startsInLabel && (
                        <span className="text-[11px] font-semibold text-amber-300">
                          {startsInLabel}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs font-bold text-white sm:text-sm">
                      {ub.title.split("—")[0]?.trim() ?? ub.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      Mulai: {startDateWib}
                      {ub.rateUpNames.length > 0
                        ? ` · Rate Up: ${ub.rateUpNames.join(", ")}`
                        : ""}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Quota, Streak & Pity Panel */}
      <div className="mb-6 grid gap-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4 backdrop-blur lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 sm:text-sm">
            Pity Banner:{" "}
            <span className="font-extrabold text-white">
              {currentPity.pityCount}
            </span>{" "}
            / {HARD_PITY}
          </div>

          {currentPity.isGuaranteed && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
              <ShieldCheck className="h-4 w-4 text-rose-400" />
              Rate Up Guaranteed (50/50 Aktif)
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setShowRatesModal(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 sm:min-h-[38px]"
          >
            <Info className="h-4 w-4 text-sky-400" />
            Detail Drop Rate
          </button>

          {/* Wishlist / Spark Progress Panel */}
          {urCards.length > 0 && (
            <div
              data-testid="spark-panel"
              className="mt-1 flex w-full flex-col gap-2.5 rounded-xl border border-amber-400/25 bg-slate-950/70 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {sparkTargetCard ? (
                  <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded-lg border border-amber-400/40 bg-slate-900">
                    <Image
                      src={sparkTargetCard.imageUrl}
                      alt={sparkTargetCard.name}
                      fill
                      sizes="36px"
                      className="object-cover object-top"
                    />
                  </div>
                ) : (
                  <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-amber-400/40 bg-amber-500/10 text-amber-300">
                    <Target className="h-4 w-4" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-200">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span className="truncate">
                        {sparkTargetCard
                          ? `Target Spark: ${sparkTargetCard.name}`
                          : "Wishlist Spark: Belum dipilih"}
                      </span>
                    </span>
                    <span className="shrink-0 font-extrabold text-white">
                      {sparkProgress.sparkPoints} / {SPARK_THRESHOLD}
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label="Progres Wishlist Spark"
                    aria-valuenow={Math.min(
                      sparkProgress.sparkPoints,
                      SPARK_THRESHOLD
                    )}
                    aria-valuemin={0}
                    aria-valuemax={SPARK_THRESHOLD}
                    className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800"
                  >
                    <div
                      className={`h-full rounded-full transition-all ${
                        sparkProgress.sparkPoints >= SPARK_THRESHOLD
                          ? "bg-gradient-to-r from-amber-300 via-rose-400 to-cyan-300"
                          : "bg-gradient-to-r from-amber-400 to-rose-400"
                      }`}
                      style={{ width: `${sparkProgress.progressPct}%` }}
                    />
                  </div>

                  <p className="mt-1 truncate text-[11px] text-slate-400">
                    {sparkProgress.canRedeem
                      ? "Siap diklaim! Tidak mereset pity banner."
                      : sparkProgress.sparkPoints >= SPARK_THRESHOLD
                        ? "Poin cukup! Pilih 1 kartu UR target untuk mengklaim."
                        : `Butuh ${sparkProgress.remainingToSpark} pull lagi di banner ini.`}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dbOffline || isSavingSpark || isRedeemingSpark}
                  onClick={() => {
                    soundManager.playClick();
                    if (!isLoggedIn) {
                      router.push("/login");
                      return;
                    }
                    setShowSparkModal(true);
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[38px] sm:flex-initial"
                >
                  <Target className="h-3.5 w-3.5" />
                  {sparkTargetCard ? "Ganti Target" : "Pilih Target Spark"}
                </button>

                {sparkProgress.sparkPoints >= SPARK_THRESHOLD && (
                  <button
                    type="button"
                    disabled={dbOffline || isRedeemingSpark || isSavingSpark}
                    onClick={handleRedeemSpark}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-3.5 py-2 text-xs font-extrabold text-white shadow-lg shadow-rose-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[38px] sm:flex-initial"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    {isRedeemingSpark
                      ? "Mengklaim..."
                      : sparkTargetCard
                        ? "Klaim Kartu Target"
                        : "Pilih & Klaim"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
          {/* Daily Quota */}
          <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-2.5">
            <div className="flex items-center gap-1 font-semibold text-sky-300">
              <Ticket className="h-3.5 w-3.5" />
              <span>Kuota Harian</span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-white">
              {isLoggedIn && limitState
                ? `${limitState.dailyRemaining} / ${limitState.dailyLimit}`
                : `${DAILY_PULL_LIMIT} / ${DAILY_PULL_LIMIT}`}
            </p>
            <DailyResetCountdown
              dailyRemaining={limitState?.dailyRemaining ?? DAILY_PULL_LIMIT}
              isLoggedIn={isLoggedIn}
              variant="inline"
            />
          </div>

          {/* Bonus Pulls & Dupe Points */}
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5">
            <div className="flex items-center gap-1 font-semibold text-amber-300">
              <Repeat2 className="h-3.5 w-3.5" />
              <span>Bonus Pull</span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-white">
              {isLoggedIn && limitState ? `${limitState.bonusPulls} Pull` : "0 Pull"}
            </p>
            <div className="mt-1 flex items-center gap-1.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${dupeProgressPct}%` }}
                />
              </div>
              <span className="text-[10px] text-amber-200/90">
                {limitState?.dupePoints ?? 0}/{DUPE_POINTS_PER_PULL}
              </span>
            </div>
          </div>

          {/* Daily Streak */}
          <div className="col-span-2 rounded-xl border border-orange-400/30 bg-orange-500/10 p-2.5 sm:col-span-1">
            <div className="flex items-center gap-1 font-semibold text-orange-300">
              <Flame className="h-3.5 w-3.5" />
              <span>Streak Harian</span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-white">
              {isLoggedIn && limitState
                ? `${limitState.currentStreak} Hari`
                : "Masuk dulu"}
            </p>
            <p className="truncate text-[10px] text-orange-200/90">
              {isLoggedIn && limitState
                ? limitState.streakActiveToday
                  ? `Aktif hari ini · Besok +${limitState.nextStreakBonusPulls}`
                  : `Pull hari ini: +${limitState.nextStreakBonusPulls} Bonus`
                : `+${STREAK_BONUS_PER_DAY}/hari (maks +${STREAK_MAX_BONUS_PULLS})`}
            </p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`mb-6 rounded-xl border p-3.5 text-sm ${
            statusMsg.type === "error"
              ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <DailyResetCountdown
        dailyRemaining={limitState?.dailyRemaining ?? 0}
        isLoggedIn={isLoggedIn}
        variant="banner"
      />

      {/* Main Banner Showcase */}
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900/95 to-indigo-950/80 shadow-2xl">
        {/* Landscape 16:9 Hero Banner */}
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/10 bg-slate-950">
          <Image
            src={activeBanner.imageUrl}
            alt={activeBanner.title}
            fill
            sizes="(max-width: 1152px) 100vw, 1152px"
            loading="eager"
            fetchPriority="high"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to right, rgba(0,0,0,0.85), rgba(0,0,0,0.25) 55%, transparent)",
            }}
          />
          <div className="relative z-10 flex h-full max-w-[74%] flex-col justify-center p-3.5 sm:max-w-[62%] sm:p-6 lg:max-w-[56%] lg:p-10">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {activeBanner.endDateIso ? (
                <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 backdrop-blur-sm sm:px-3 sm:py-1 sm:text-xs">
                  <Sparkles className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="truncate">
                    EVENT TERBATAS
                    {nowDate
                      ? (() => {
                          const rem = formatBannerRemainingTime(
                            activeBanner.endDateIso,
                            nowDate
                          );
                          return rem ? ` · ${rem}` : "";
                        })()
                      : ""}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/45 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-200 backdrop-blur-sm sm:px-3 sm:py-1 sm:text-xs">
                  <Sparkles className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  PERMANEN
                </span>
              )}
            </div>

            <h1 className="mt-1.5 line-clamp-2 text-base font-extrabold leading-tight tracking-tight text-white drop-shadow-sm sm:mt-3 sm:line-clamp-none sm:text-3xl lg:text-4xl">
              {activeBanner.title}
            </h1>

            <p className="mt-1.5 line-clamp-2 text-[11px] font-semibold text-amber-200 sm:mt-2.5 sm:text-sm">
              Rate Up:{" "}
              {rateUpCards.length > 0
                ? rateUpCards.map((c) => c.name).join(" · ")
                : featuredCard?.name ?? "Standard"}
            </p>
          </div>
        </div>

        <div className="grid gap-8 p-5 sm:p-6 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:p-8">
          <div className="flex min-w-0 flex-col justify-between gap-6">
            <p className="max-w-xl text-sm leading-relaxed text-slate-300">
              Peluang dasar UR{" "}
              <strong className="text-rose-300">
                {(GACHA_RATES.UR * 100).toFixed(1)}%
              </strong>{" "}
              dengan Soft Pity mulai pull ke-{SOFT_PITY_START} dan Hard Pity di
              pull ke-{HARD_PITY}. Setiap duplikat otomatis dikonversi menjadi
              Bonus Pull persisten!
            </p>

            <div className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60 p-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Kartu Rate Up Banner (50/50)
                </p>
                <p className="mt-1 text-base font-bold text-white sm:text-lg">
                  {rateUpCards.length > 0
                    ? rateUpCards.map((c) => c.name).join(" · ")
                    : featuredCard?.name}{" "}
                  (UR)
                </p>
                <p className="text-xs text-slate-400">
                  {rateUpCards.length > 0
                    ? Array.from(new Set(rateUpCards.map((c) => c.series))).join(
                        " · "
                      )
                    : featuredCard?.series}
                </p>
                <p className="mt-2 text-xs text-slate-300">
                  Total pool banner: {activeBanner.cards.length} karakter (R,
                  SR, SSR, UR).
                </p>
              </div>

            {rateUpCards.length > 0 && (
              <div className="border-t border-white/10 pt-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Kartu Rate Up Banner ({rateUpCards.length})
                  </p>
                  {activeBanner.nextRotationLabel && (
                    <span
                      data-testid="banner-next-rotation"
                      className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200"
                    >
                      <CalendarClock className="h-3 w-3 shrink-0" />
                      {activeBanner.nextRotationLabel}
                    </span>
                  )}
                </div>
                <div className="flex snap-x gap-2.5 overflow-x-auto pb-1">
                  {rateUpCards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        setPreviewCard({
                          id: card.id,
                          name: card.name,
                          series: card.series,
                          rarity: card.rarity,
                          imageUrl: card.imageUrl,
                          description: card.description,
                          isRateUp: card.isRateUp,
                        });
                      }}
                      className="group flex w-20 shrink-0 snap-start flex-col items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 p-1.5 text-center transition hover:border-rose-400/60 hover:bg-slate-900"
                    >
                      <div className="relative h-24 w-16 overflow-hidden rounded-lg border border-white/15 bg-slate-950">
                        <Image
                          src={card.imageUrl}
                          alt={card.name}
                          fill
                          sizes="64px"
                          className="object-cover object-top transition group-hover:scale-105"
                        />
                        <span className="absolute left-1 top-1 rounded bg-gradient-to-r from-rose-500 via-amber-300 to-cyan-400 px-1 py-0.5 text-[9px] font-extrabold leading-none text-slate-950">
                          {card.rarity}
                        </span>
                      </div>
                      <span className="w-full truncate text-[11px] font-semibold text-white">
                        {card.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pull Actions */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handlePull(1)}
              disabled={
                isPulling || dbOffline || (isLoggedIn && totalAvailable < 1)
              }
              className="flex min-h-[58px] w-full flex-col items-center justify-center rounded-2xl border border-white/20 bg-slate-800 px-5 py-3 text-white shadow-lg transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:border-white/15 disabled:bg-slate-800/90 disabled:text-slate-300 disabled:shadow-none"
            >
              <span className="text-base font-extrabold">
                {isLoggedIn ? "1x Pull" : "Masuk untuk 1x Pull"}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-sky-200">
                <Ticket className="h-3.5 w-3.5" />1 Pull
              </span>
            </button>

            <button
              type="button"
              onClick={() => handlePull(10)}
              disabled={
                isPulling || dbOffline || (isLoggedIn && totalAvailable < 10)
              }
              className="flex min-h-[58px] w-full flex-col items-center justify-center rounded-2xl bg-gradient-to-r from-rose-600 via-rose-500 to-indigo-600 px-5 py-3 text-white shadow-xl shadow-rose-600/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:border disabled:border-white/15 disabled:bg-slate-800 disabled:bg-none disabled:text-slate-300 disabled:shadow-none"
            >
              <span className="text-base font-extrabold">
                {isPulling
                  ? "Memanggil..."
                  : isLoggedIn
                    ? "10x Pull (Garansi SR+)"
                    : "Masuk untuk 10x Pull"}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-white/95">
                <Ticket className="h-3.5 w-3.5" />
                10 Pull · Sisa {isLoggedIn ? totalAvailable : DAILY_PULL_LIMIT}
              </span>
            </button>
          </div>
        </div>

        {/* Featured UR Holo Preview */}
        <div className="flex flex-col items-center justify-center">
          {featuredCard && (
            <div className="relative rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-4 shadow-2xl sm:p-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 -z-10 rounded-[32px] bg-[radial-gradient(circle,_rgba(244,63,94,0.22),_rgba(99,102,241,0.12)_55%,_transparent_75%)] blur-xl"
              />
              <div className="w-56 sm:w-64 lg:w-[284px]">
                <HoloCard
                  name={featuredCard.name}
                  series={featuredCard.series}
                  rarity={featuredCard.rarity}
                  imageUrl={featuredCard.imageUrl}
                  description={featuredCard.description}
                  isRateUp={featuredCard.isRateUp}
                  variant="reveal"
                  interactive={true}
                  flippable={true}
                />
              </div>
            </div>
          )}
          <p className="mt-3 text-center text-xs text-slate-300">
            Geser kartu untuk tilt 3D · Ketuk kartu untuk melihat detail
          </p>
        </div>
        </div>
      </div>

      {/* Drop Rate Modal */}
      {showRatesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detail Drop Rate dan Aturan v2"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-slate-900 p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Detail Drop Rate, Pity, Duplikat & Streak
              </h2>
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setShowRatesModal(false);
                }}
                aria-label="Tutup modal drop rate"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-slate-300">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3">
                  <p className="text-xs font-semibold text-rose-300">UR</p>
                  <p className="text-lg font-extrabold text-white">0,3%</p>
                </div>
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
                  <p className="text-xs font-semibold text-amber-300">SSR</p>
                  <p className="text-lg font-extrabold text-white">1,5%</p>
                </div>
                <div className="rounded-xl border border-purple-400/30 bg-purple-500/10 p-3">
                  <p className="text-xs font-semibold text-purple-300">SR</p>
                  <p className="text-lg font-extrabold text-white">8,2%</p>
                </div>
                <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3">
                  <p className="text-xs font-semibold text-sky-300">R</p>
                  <p className="text-lg font-extrabold text-white">90,0%</p>
                </div>
              </div>

              <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-300">
                <li>
                  <strong>Limit Harian:</strong> {DAILY_PULL_LIMIT} pull per
                  hari kalender WIB (reset pukul 00:00 WIB, sisa harian tidak
                  menumpuk).
                </li>
                <li>
                  <strong>Soft & Hard Pity:</strong> Peluang UR meningkat
                  bertahap mulai pull ke-{SOFT_PITY_START} dan dijamin 100% UR
                  pada pull ke-{HARD_PITY}.
                </li>
                <li>
                  <strong>Sistem 50/50:</strong> Saat mendapat UR, 50% peluang
                  mendapat UR Rate Up banner. Jika kalah, UR berikutnya di
                  banner ini dijamin Rate Up.
                </li>
                <li>
                  <strong>Wishlist / Spark ({SPARK_THRESHOLD} Pull):</strong>{" "}
                  Setiap pull pada banner memberi +1 poin Spark di banner
                  tersebut (termasuk sebelum target dipilih). Pilih 1 kartu UR
                  target di banner ini; saat mencapai {SPARK_THRESHOLD} poin,
                  Anda dapat mengklaim kartu target langsung (−{SPARK_THRESHOLD}{" "}
                  poin). Spark independen dari pity 120/150 &amp; 50/50 (klaim
                  Spark tidak mereset pity, mendapat UR natural tidak menghapus
                  poin, dan mengganti target tidak mereset poin). Jika kartu
                  target sudah dimiliki, konversi duplikat UR (+
                  {DUPE_CONVERSION_POINTS.UR.toLocaleString("id-ID")} poin)
                  tetap berlaku.
                </li>
                <li>
                  <strong>Garansi 10-Pull:</strong> Minimal 1 kartu SR atau
                  lebih tinggi setiap 10x Pull.
                </li>
                <li>
                  <strong>Streak Harian WIB:</strong> Pull pertama setiap hari
                  WIB berturut-turut menganugerahkan +{STREAK_BONUS_PER_DAY} Bonus
                  Pull/hari hingga maksimal +{STREAK_MAX_BONUS_PULLS} Bonus
                  Pull/hari (persisten lintas hari).
                </li>
              </ul>

              <div className="rounded-xl border border-amber-400/25 bg-amber-500/5 p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  Konversi Kartu Duplikat ({DUPE_POINTS_PER_PULL} Poin = +1
                  Bonus Pull)
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                    <span className="font-bold text-sky-300">R:</span> +
                    {DUPE_CONVERSION_POINTS.R} poin
                  </div>
                  <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                    <span className="font-bold text-purple-300">SR:</span> +
                    {DUPE_CONVERSION_POINTS.SR} poin (+1 pull)
                  </div>
                  <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                    <span className="font-bold text-amber-300">SSR:</span> +
                    {DUPE_CONVERSION_POINTS.SSR} poin (+5 pull)
                  </div>
                  <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                    <span className="font-bold text-rose-300">UR:</span> +
                    {DUPE_CONVERSION_POINTS.UR.toLocaleString("id-ID")} poin (+15
                    pull)
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Daftar Kartu Banner ({activeBanner.cards.length})
                  </h3>
                  <label className="relative block w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={cardSearch}
                      onChange={(e) => setCardSearch(e.target.value)}
                      placeholder="Cari nama atau seri..."
                      aria-label="Cari kartu di banner"
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950 py-1.5 pl-8 pr-3 text-base text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none sm:min-h-[38px] sm:text-xs"
                    />
                  </label>
                </div>

                {(() => {
                  const query = cardSearch.trim().toLowerCase();
                  const isSearching = query.length > 0;
                  const filteredGroups = RARITY_GROUPS.map((groupRarity) => {
                    const groupCards = activeBanner.cards.filter((c) => {
                      if (c.rarity !== groupRarity) return false;
                      if (!isSearching) return true;
                      return (
                        c.name.toLowerCase().includes(query) ||
                        c.series.toLowerCase().includes(query)
                      );
                    });
                    return { groupRarity, groupCards };
                  }).filter((g) => g.groupCards.length > 0);

                  if (filteredGroups.length === 0) {
                    return (
                      <p className="rounded-xl border border-white/10 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
                        Tidak ada kartu yang cocok dengan pencarian.
                      </p>
                    );
                  }

                  return filteredGroups.map(({ groupRarity, groupCards }) => (
                    <details
                      key={`${groupRarity}-${isSearching ? "search" : "browse"}`}
                      open={isSearching || groupRarity === "UR"}
                      className="group rounded-xl border border-white/10 bg-slate-950/45"
                    >
                      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/5">
                        <span>
                          {groupRarity} ({groupCards.length})
                        </span>
                        <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
                      </summary>
                      <div className="grid grid-cols-1 gap-1.5 border-t border-white/10 p-2.5 text-xs sm:grid-cols-2">
                        {groupCards.map((c) => (
                          <div
                            key={c.id}
                            className="flex min-w-0 items-center justify-between rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5"
                          >
                            <span className="truncate font-medium text-white">
                              {c.name}
                            </span>
                            <span className="ml-2 shrink-0 text-[11px] font-bold text-amber-300">
                              {c.rarity}
                              {c.isRateUp ? " ★ Rate Up" : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    </details>
                  ));
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summon Animation Overlay */}
      {summonResult && (
        <SummonAnimation
          cards={summonResult.cards}
          conversionSummary={summonResult.conversionSummary}
          bannerTitle={summonResult.bannerTitle}
          pullBatchId={summonResult.pullBatchId}
          pulledAtIso={summonResult.pulledAtIso}
          onClose={() => setSummonResult(null)}
        />
      )}

      <SparkSelectorModal
        isOpen={showSparkModal}
        bannerTitle={activeBanner.title}
        urCards={urCards}
        currentTargetCardId={sparkTargetCard?.id ?? null}
        sparkPoints={sparkProgress.sparkPoints}
        isSaving={isSavingSpark}
        onSelect={handleSelectSparkTarget}
        onClose={() => setShowSparkModal(false)}
      />

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}
