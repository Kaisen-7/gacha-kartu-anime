"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Flame,
  Gift,
  Lock,
  Sparkles,
  Target,
  Ticket,
} from "lucide-react";
import { claimAchievement, claimDailyMission } from "@/actions/missions";
import { DailyResetCountdown } from "@/components/gacha/DailyResetCountdown";
import { LoginCalendarCard } from "@/components/gacha/LoginCalendarCard";
import type { EvaluatedLoginCalendarState } from "@/lib/login-calendar";
import type {
  EvaluatedMissionItem,
  MissionProgressMetrics,
} from "@/lib/missions";
import { soundManager } from "@/lib/sound";

export interface MissionsViewProps {
  dailyMissions: EvaluatedMissionItem[];
  achievements: EvaluatedMissionItem[];
  metrics: MissionProgressMetrics;
  dailyRemaining: number;
  bonusPulls: number;
  loginCalendar?: EvaluatedLoginCalendarState;
}

export function MissionsView({
  dailyMissions: initialDailyMissions,
  achievements: initialAchievements,
  metrics,
  dailyRemaining,
  bonusPulls: initialBonusPulls,
  loginCalendar,
}: MissionsViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"daily" | "achievements">("daily");
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [dailyOverride, setDailyOverride] = useState<{
    base: EvaluatedMissionItem[];
    value: EvaluatedMissionItem[];
  }>({
    base: initialDailyMissions,
    value: initialDailyMissions,
  });

  const [achOverride, setAchOverride] = useState<{
    base: EvaluatedMissionItem[];
    value: EvaluatedMissionItem[];
  }>({
    base: initialAchievements,
    value: initialAchievements,
  });

  const [bonusOverride, setBonusOverride] = useState<{
    base: number;
    value: number;
  }>({
    base: initialBonusPulls,
    value: initialBonusPulls,
  });

  const dailyMissions =
    dailyOverride.base === initialDailyMissions
      ? dailyOverride.value
      : initialDailyMissions;

  const achievements =
    achOverride.base === initialAchievements
      ? achOverride.value
      : initialAchievements;

  const bonusPulls =
    bonusOverride.base === initialBonusPulls
      ? bonusOverride.value
      : initialBonusPulls;

  const claimableDailyCount = dailyMissions.filter(
    (m) => m.status === "claimable"
  ).length;
  const claimableAchCount = achievements.filter(
    (a) => a.status === "claimable"
  ).length;

  async function handleClaim(kind: "daily" | "achievement", item: EvaluatedMissionItem) {
    if (claimingId || item.status !== "claimable") return;
    setFeedback(null);
    setClaimingId(item.id);
    soundManager.playClick();

    try {
      const res =
        kind === "daily"
          ? await claimDailyMission(item.id)
          : await claimAchievement(item.id);

      if (!res.ok) {
        soundManager.playError();
        if (res.code === "UNAUTHORIZED") {
          router.push("/login");
          return;
        }
        setFeedback({ type: "error", text: res.error });
        return;
      }

      setBonusOverride({
        base: initialBonusPulls,
        value: res.nextBonusPulls,
      });

      if (kind === "daily") {
        setDailyOverride({
          base: initialDailyMissions,
          value: dailyMissions.map((m) =>
            m.id === item.id ? { ...m, status: "claimed" } : m
          ),
        });
      } else {
        setAchOverride({
          base: initialAchievements,
          value: achievements.map((a) =>
            a.id === item.id ? { ...a, status: "claimed" } : a
          ),
        });
      }

      setFeedback({
        type: "success",
        text: `Berhasil mengklaim "${item.title}"! +${res.rewardPulls} Bonus Pull ditambahkan.`,
      });
      router.refresh();
    } catch {
      soundManager.playError();
      setFeedback({
        type: "error",
        text: "Gagal memproses klaim hadiah. Silakan coba lagi.",
      });
    } finally {
      setClaimingId(null);
    }
  }

  const visibleItems = activeTab === "daily" ? dailyMissions : achievements;

  return (
    <div className="space-y-6">
      {/* 7-Day Cumulative Login Calendar */}
      {loginCalendar && (
        <LoginCalendarCard
          calendar={loginCalendar}
          onClaimSuccess={({ nextBonusPulls }) => {
            setBonusOverride({
              base: initialBonusPulls,
              value: nextBonusPulls,
            });
          }}
        />
      )}

      {/* Stats Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="min-w-0 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Gift className="h-4 w-4 shrink-0" />
            <span className="truncate">Bonus Pull Aktif</span>
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-white">
            {bonusPulls}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-200/80">
            Persisten lintas hari
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
            <Ticket className="h-4 w-4 shrink-0" />
            <span className="truncate">Pull Hari Ini (WIB)</span>
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-white">
            {metrics.dailyPulls}
          </p>
          <DailyResetCountdown
            dailyRemaining={dailyRemaining}
            isLoggedIn={true}
            variant="inline"
          />
        </div>

        <div className="min-w-0 rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span className="truncate">Total Pull / Unik</span>
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-white">
            {metrics.totalPulls}
          </p>
          <p className="mt-0.5 text-[11px] text-indigo-200/80">
            {metrics.uniqueCards} kartu unik ({metrics.uniqueUr} UR ·{" "}
            {metrics.uniqueSsr} SSR)
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-orange-400/30 bg-orange-500/10 p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-300">
            <Flame className="h-4 w-4 shrink-0" />
            <span className="truncate">Streak Terpanjang</span>
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-white">
            {metrics.longestStreak} Hari
          </p>
          <Link
            href="/gacha"
            className="mt-0.5 inline-flex min-h-[44px] items-center text-[11px] font-semibold text-orange-200 underline decoration-orange-400/60 underline-offset-2 hover:text-white sm:min-h-[28px]"
          >
            Lanjut summon di Gacha →
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border p-3.5 text-sm ${
            feedback.type === "success"
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-400/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Kategori Misi dan Achievement"
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "daily"}
          onClick={() => {
            soundManager.playClick();
            setActiveTab("daily");
          }}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            activeTab === "daily"
              ? "border-rose-400/60 bg-rose-500/20 text-white"
              : "border-white/10 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Target className="h-4 w-4 text-rose-300" />
          <span>Misi Harian</span>
          {claimableDailyCount > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
              {claimableDailyCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "achievements"}
          onClick={() => {
            soundManager.playClick();
            setActiveTab("achievements");
          }}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            activeTab === "achievements"
              ? "border-indigo-400/60 bg-indigo-500/20 text-white"
              : "border-white/10 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Award className="h-4 w-4 text-amber-300" />
          <span>Achievement</span>
          {claimableAchCount > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
              {claimableAchCount}
            </span>
          )}
        </button>
      </div>

      {/* Mission / Achievement Cards */}
      <div className="grid gap-3">
        {visibleItems.map((item) => {
          const pct = Math.min(
            100,
            Math.round((item.progress / Math.max(1, item.target)) * 100)
          );
          const isClaiming = claimingId === item.id;

          return (
            <div
              key={item.id}
              data-mission-id={item.id}
              className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition sm:flex-row sm:items-center ${
                item.status === "claimable"
                  ? "border-amber-400/50 bg-gradient-to-r from-amber-500/10 via-slate-900/90 to-slate-900"
                  : item.status === "claimed"
                    ? "border-emerald-400/25 bg-slate-900/50"
                    : "border-white/10 bg-slate-900/75"
              }`}
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-white">
                    {item.title}
                  </h2>
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-extrabold text-amber-200">
                    +{item.rewardPulls} Bonus Pull
                  </span>
                </div>
                <p className="text-xs text-slate-400 sm:text-sm">
                  {item.description}
                </p>
                <div className="flex items-center gap-3 pt-0.5">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all ${
                        item.status === "claimed"
                          ? "bg-emerald-400"
                          : item.status === "claimable"
                            ? "bg-amber-400"
                            : "bg-indigo-400"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-slate-300">
                    {item.progress} / {item.target}
                  </span>
                </div>
              </div>

              <div className="shrink-0">
                {item.status === "claimed" ? (
                  <span className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 sm:w-auto">
                    <CheckCircle2 className="h-4 w-4" />
                    Diklaim
                  </span>
                ) : item.status === "claimable" ? (
                  <button
                    type="button"
                    disabled={isClaiming}
                    onClick={() =>
                      handleClaim(
                        activeTab === "daily" ? "daily" : "achievement",
                        item
                      )
                    }
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-4 py-2 text-xs font-extrabold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
                  >
                    <Gift className="h-4 w-4" />
                    {isClaiming
                      ? "Mengklaim..."
                      : `Klaim +${item.rewardPulls} Bonus Pull`}
                  </button>
                ) : (
                  <span className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-400 sm:w-auto">
                    <Lock className="h-3.5 w-3.5" />
                    Belum Selesai
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
