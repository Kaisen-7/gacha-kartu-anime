"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Coins,
  Gift,
  Info,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { pullGacha, type PulledCardDTO } from "@/actions/gacha";
import { claimDaily } from "@/actions/reward";
import {
  COST_PER_PULL,
  DAILY_REWARD_COINS,
  GACHA_RATES,
  HARD_PITY,
  SOFT_PITY_START,
  type RarityValue,
} from "@/lib/gacha-rates";
import { HoloCard } from "./HoloCard";
import { SummonAnimation } from "./SummonAnimation";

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

export interface BannerViewProps {
  banner: {
    id: string;
    title: string;
    imageUrl: string;
    costPerPull: number;
    cards: BannerCardItem[];
  };
  initialCoins: number | null;
  initialPityCount: number;
  initialIsGuaranteed: boolean;
  isLoggedIn: boolean;
  dbOffline?: boolean;
}

export function BannerView({
  banner,
  initialCoins,
  initialPityCount,
  initialIsGuaranteed,
  isLoggedIn,
  dbOffline = false,
}: BannerViewProps) {
  const router = useRouter();
  const [coins, setCoins] = useState<number>(initialCoins ?? 0);
  const [pityCount, setPityCount] = useState<number>(initialPityCount);
  const [isGuaranteed, setIsGuaranteed] = useState<boolean>(
    initialIsGuaranteed
  );
  const [isPulling, setIsPulling] = useState<boolean>(false);
  const [isClaiming, setIsClaiming] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [showRatesModal, setShowRatesModal] = useState<boolean>(false);
  const [pulledCards, setPulledCards] = useState<PulledCardDTO[] | null>(null);

  const unitCost = banner.costPerPull || COST_PER_PULL;
  const featuredCard =
    banner.cards.find((c) => c.isRateUp) ??
    banner.cards.find((c) => c.rarity === "UR") ??
    banner.cards[0];

  async function handlePull(count: 1 | 10) {
    setStatusMsg(null);
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    setIsPulling(true);
    try {
      const res = await pullGacha(banner.id, count);
      if (!res.ok) {
        if (res.code === "UNAUTHORIZED") {
          router.push("/login");
          return;
        }
        setStatusMsg({ type: "error", text: res.error });
        return;
      }

      setCoins(res.remainingCoins);
      setPityCount(res.pityCount);
      setIsGuaranteed(res.isGuaranteed);
      setPulledCards(res.cards);
      router.refresh();
    } catch {
      setStatusMsg({
        type: "error",
        text: "Gagal memproses pull. Coba lagi beberapa saat.",
      });
    } finally {
      setIsPulling(false);
    }
  }

  async function handleClaimDaily() {
    setStatusMsg(null);
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    setIsClaiming(true);
    try {
      const res = await claimDaily();
      if (!res.ok) {
        setStatusMsg({ type: "error", text: res.error });
        return;
      }
      setCoins(res.coins);
      setStatusMsg({
        type: "success",
        text: `Berhasil mengklaim +${res.addedCoins} koin harian!`,
      });
      router.refresh();
    } catch {
      setStatusMsg({
        type: "error",
        text: "Gagal mengklaim koin harian.",
      });
    } finally {
      setIsClaiming(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      {dbOffline && (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          Database belum tersambung atau belum di-seed. Menampilkan pratinjau
          banner — jalankan <code className="font-mono">npx prisma db push</code>{" "}
          dan <code className="font-mono">npx prisma db seed</code> untuk
          mengaktifkan transaksi pull nyata.
        </div>
      )}

      {/* Top Info Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/75 p-4 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-2 text-sm font-semibold text-indigo-200">
            Pity: <span className="font-extrabold text-white">{pityCount}</span>{" "}
            / {HARD_PITY}
          </div>
          {isGuaranteed && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
              <ShieldCheck className="h-4 w-4 text-rose-400" />
              Rate Up Guaranteed (50/50 Aktif)
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowRatesModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <Info className="h-4 w-4 text-sky-400" />
            Detail Drop Rate
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleClaimDaily}
            disabled={isClaiming || dbOffline}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Gift className="h-4 w-4 text-emerald-400" />
            {isClaiming
              ? "Mengklaim..."
              : `Klaim Harian (+${DAILY_REWARD_COINS})`}
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2 text-sm font-bold text-amber-300">
            <Coins className="h-4 w-4 text-amber-400" />
            <span>
              {isLoggedIn ? `${coins.toLocaleString("id-ID")} Koin` : "Tamu"}
            </span>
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

      {/* Main Banner Showcase */}
      <div className="grid gap-8 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900/95 to-indigo-950/80 p-6 shadow-2xl lg:grid-cols-[1.35fr_1fr] lg:p-8">
        <div className="flex flex-col justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-300">
              <Sparkles className="h-3.5 w-3.5" />
              Featured Banner Aktif
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {banner.title}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
              Peluang dasar UR{" "}
              <strong className="text-rose-300">
                {(GACHA_RATES.UR * 100).toFixed(1)}%
              </strong>{" "}
              dengan Soft Pity mulai pull ke-{SOFT_PITY_START} dan Hard Pity di
              pull ke-{HARD_PITY}. Setiap 10x Pull menjamin minimal 1 kartu SR
              atau lebih tinggi.
            </p>
          </div>

          <div className="relative flex flex-col items-start gap-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60 p-4 sm:flex-row sm:items-center">
            <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-xl border border-white/15">
              <Image
                src={banner.imageUrl}
                alt={banner.title}
                fill
                sizes="96px"
                className="object-cover"
              />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Kartu Rate Up Utama (50/50)
              </p>
              <p className="mt-1 text-lg font-bold text-white">
                {featuredCard?.name ?? "Frieren"} ({featuredCard?.rarity ?? "UR"})
              </p>
              <p className="text-xs text-slate-400">
                {featuredCard?.series ?? "Frieren: Beyond Journey's End"}
              </p>
              <p className="mt-2 text-xs text-slate-300">
                Total pool banner: {banner.cards.length} karakter (R, SR, SSR,
                UR).
              </p>
            </div>
          </div>

          {/* Pull Actions */}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handlePull(1)}
              disabled={isPulling || dbOffline}
              className="flex flex-1 min-w-[170px] flex-col items-center justify-center rounded-2xl border border-white/15 bg-slate-800/90 px-6 py-3.5 text-white shadow-lg transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="text-base font-extrabold">
                {isLoggedIn ? "1x Pull" : "Masuk untuk 1x Pull"}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                {unitCost} Koin
              </span>
            </button>

            <button
              type="button"
              onClick={() => handlePull(10)}
              disabled={isPulling || dbOffline}
              className="flex flex-1 min-w-[190px] flex-col items-center justify-center rounded-2xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-3.5 text-white shadow-xl shadow-rose-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="text-base font-extrabold">
                {isPulling
                  ? "Memanggil..."
                  : isLoggedIn
                    ? "10x Pull (Garansi SR+)"
                    : "Masuk untuk 10x Pull"}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-white/90">
                <Coins className="h-3.5 w-3.5" />
                {(unitCost * 10).toLocaleString("id-ID")} Koin
              </span>
            </button>
          </div>
        </div>

        {/* Featured UR Holo Preview */}
        <div className="flex flex-col items-center justify-center">
          {featuredCard && (
            <div className="w-60 sm:w-64">
              <HoloCard
                name={featuredCard.name}
                series={featuredCard.series}
                rarity={featuredCard.rarity}
                imageUrl={featuredCard.imageUrl}
                description={featuredCard.description}
                isRateUp={featuredCard.isRateUp}
              />
            </div>
          )}
          <p className="mt-3 text-center text-xs text-slate-400">
            Geser kursor di atas kartu UR untuk melihat efek holografik 3D
          </p>
        </div>
      </div>

      {/* Drop Rate Modal */}
      {showRatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Detail Drop Rate & Aturan Pity
              </h2>
              <button
                type="button"
                onClick={() => setShowRatesModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-300">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3">
                  <p className="text-xs font-semibold text-rose-300">UR (Rate Up / Std)</p>
                  <p className="text-lg font-extrabold text-white">0,6%</p>
                </div>
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
                  <p className="text-xs font-semibold text-amber-300">SSR</p>
                  <p className="text-lg font-extrabold text-white">2,4%</p>
                </div>
                <div className="rounded-xl border border-purple-400/30 bg-purple-500/10 p-3">
                  <p className="text-xs font-semibold text-purple-300">SR</p>
                  <p className="text-lg font-extrabold text-white">12,0%</p>
                </div>
                <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3">
                  <p className="text-xs font-semibold text-sky-300">R</p>
                  <p className="text-lg font-extrabold text-white">85,0%</p>
                </div>
              </div>

              <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-300">
                <li>
                  <strong>Soft Pity:</strong> Peluang UR meningkat bertahap
                  mulai pull ke-{SOFT_PITY_START}.
                </li>
                <li>
                  <strong>Hard Pity:</strong> Dijamin mendapatkan kartu UR pada
                  pull ke-{HARD_PITY}, lalu penghitung pity di-reset ke 0.
                </li>
                <li>
                  <strong>Sistem 50/50:</strong> Saat mendapat UR, ada peluang
                  50% mendapat kartu Rate Up. Jika kalah 50/50, UR berikutnya
                  dijamin kartu Rate Up.
                </li>
                <li>
                  <strong>Garansi 10-Pull:</strong> Setiap 10x Pull dijamin
                  berisi minimal 1 kartu SR atau lebih tinggi.
                </li>
              </ul>

              <div className="pt-2">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Daftar Kartu Banner ({banner.cards.length})
                </h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {banner.cards.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1.5"
                    >
                      <span className="truncate font-medium text-white">
                        {c.name}
                      </span>
                      <span className="ml-2 shrink-0 font-bold text-amber-300">
                        {c.rarity}
                        {c.isRateUp ? " ★" : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summon Animation Overlay */}
      {pulledCards && (
        <SummonAnimation
          cards={pulledCards}
          onClose={() => setPulledCards(null)}
        />
      )}
    </div>
  );
}
