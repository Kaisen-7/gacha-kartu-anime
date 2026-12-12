"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Crown,
  Gift,
  Lock,
  Sparkles,
} from "lucide-react";
import { claimDailyLoginReward } from "@/actions/login-calendar";
import type { EvaluatedLoginCalendarState } from "@/lib/login-calendar";
import { soundManager } from "@/lib/sound";

export interface LoginCalendarCardProps {
  calendar: EvaluatedLoginCalendarState;
  onClaimSuccess?: (payload: {
    nextBonusPulls: number;
    rewardPulls: number;
    dayIndex: number;
    cycleNumber: number;
  }) => void;
}

export function LoginCalendarCard({
  calendar: initialCalendar,
  onClaimSuccess,
}: LoginCalendarCardProps) {
  const router = useRouter();
  const [isClaiming, setIsClaiming] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [calendarOverride, setCalendarOverride] = useState<{
    base: EvaluatedLoginCalendarState;
    value: EvaluatedLoginCalendarState;
  }>({
    base: initialCalendar,
    value: initialCalendar,
  });

  const calendar =
    calendarOverride.base === initialCalendar
      ? calendarOverride.value
      : initialCalendar;

  async function handleClaim() {
    if (isClaiming || !calendar.canClaimToday || !calendar.nextClaimDayIndex) {
      return;
    }

    setFeedback(null);
    setIsClaiming(true);
    soundManager.playClick();

    try {
      const res = await claimDailyLoginReward();

      if (!res.ok) {
        soundManager.playError();
        if (res.code === "UNAUTHORIZED") {
          router.push("/login?from=missions");
          return;
        }
        setFeedback({ type: "error", text: res.error });
        if (res.code === "ALREADY_CLAIMED") {
          router.refresh();
        }
        return;
      }

      const updatedDays = calendar.days.map((day) => {
        if (day.dayIndex === res.dayIndex) {
          return {
            ...day,
            status: "claimed" as const,
            claimedWibDateKey: res.wibDateKey,
          };
        }
        if (day.status === "claimable") {
          return {
            ...day,
            status: "upcoming" as const,
          };
        }
        return day;
      });

      const nextClaimedCount = updatedDays.filter(
        (d) => d.status === "claimed"
      ).length;

      setCalendarOverride({
        base: initialCalendar,
        value: {
          ...calendar,
          cycleNumber: res.cycleNumber,
          claimedToday: true,
          canClaimToday: false,
          nextClaimDayIndex: null,
          nextClaimRewardPulls: 0,
          claimedCountInCycle: nextClaimedCount,
          completedCyclesCount:
            nextClaimedCount >= calendar.days.length
              ? calendar.completedCyclesCount + 1
              : calendar.completedCyclesCount,
          days: updatedDays,
        },
      });

      onClaimSuccess?.({
        nextBonusPulls: res.nextBonusPulls,
        rewardPulls: res.rewardPulls,
        dayIndex: res.dayIndex,
        cycleNumber: res.cycleNumber,
      });

      setFeedback({
        type: "success",
        text: `Berhasil mengklaim Kalender Login Hari ${res.dayIndex} (Siklus #${res.cycleNumber})! +${res.rewardPulls} Bonus Pull ditambahkan.`,
      });
      router.refresh();
    } catch {
      soundManager.playError();
      setFeedback({
        type: "error",
        text: "Gagal memproses klaim kalender login. Silakan coba lagi.",
      });
    } finally {
      setIsClaiming(false);
    }
  }

  return (
    <section
      aria-label="Kalender Hadiah Login 7 Hari"
      data-testid="login-calendar-card"
      className="rounded-3xl border border-amber-400/30 bg-gradient-to-br from-slate-900 via-slate-900/95 to-indigo-950/60 p-4 shadow-xl sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <CalendarDays className="h-4 w-4" />
            </span>
            <h2 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
              Kalender Hadiah Login 7 Hari
            </h2>
            <span className="rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-200">
              Siklus #{calendar.cycleNumber} · {calendar.claimedCountInCycle}/7
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Akumulatif (tidak reset bila bolong), maks 1 klaim per hari WIB.
            Total{" "}
            <strong className="text-amber-300">
              +{calendar.totalCycleReward} Bonus Pull
            </strong>{" "}
            per siklus!
          </p>
        </div>

        <div className="shrink-0">
          {calendar.canClaimToday && calendar.nextClaimDayIndex !== null ? (
            <button
              type="button"
              disabled={isClaiming}
              onClick={handleClaim}
              data-testid="login-calendar-claim-btn"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-rose-500/20 transition hover:brightness-110 disabled:opacity-60 sm:w-auto sm:text-sm"
            >
              <Gift className="h-4 w-4 shrink-0" />
              <span>
                {isClaiming
                  ? "Mengklaim..."
                  : `Klaim Hari ${calendar.nextClaimDayIndex} (+${calendar.nextClaimRewardPulls} Pull)`}
              </span>
            </button>
          ) : (
            <span
              data-testid="login-calendar-claimed-badge"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 sm:w-auto"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Sudah Diklaim Hari Ini (WIB)
            </span>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-4 rounded-2xl border p-3 text-xs sm:text-sm ${
            feedback.type === "success"
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-400/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 7-Day Reward Grid */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {calendar.days.map((day) => {
          const isClaimable = day.status === "claimable";
          const isClaimed = day.status === "claimed";
          const isDay7 = day.isMilestone;

          const cardClass = isClaimed
            ? "border-emerald-400/35 bg-emerald-500/10"
            : isClaimable
              ? isDay7
                ? "border-amber-300 bg-gradient-to-br from-amber-400/25 via-rose-500/20 to-indigo-500/25 ring-2 ring-amber-400/50"
                : "border-amber-400/70 bg-gradient-to-b from-amber-500/20 to-slate-900/90 ring-1 ring-amber-400/40"
              : isDay7
                ? "border-amber-400/45 bg-gradient-to-br from-amber-500/15 via-rose-500/10 to-indigo-500/15"
                : "border-white/10 bg-slate-950/65";

          const content = (
            <>
              <div className="flex w-full items-center justify-between gap-1">
                <span
                  className={`text-[11px] font-bold ${
                    isDay7 ? "text-amber-200" : "text-slate-300"
                  }`}
                >
                  {day.label}
                </span>
                {isDay7 ? (
                  <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                ) : isClaimed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : isClaimable ? (
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                ) : (
                  <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                )}
              </div>

              <div className="my-2 flex flex-col items-center justify-center text-center">
                <span
                  className={`text-xl font-black tracking-tight ${
                    isDay7
                      ? "bg-gradient-to-r from-amber-200 via-rose-200 to-indigo-200 bg-clip-text text-transparent"
                      : isClaimed
                        ? "text-emerald-200"
                        : isClaimable
                          ? "text-amber-300"
                          : "text-white"
                  }`}
                >
                  +{day.rewardPulls}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Bonus Pull
                </span>
              </div>

              <div className="mt-auto w-full text-center">
                {isClaimed ? (
                  <span className="inline-block w-full rounded-lg bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    Diklaim
                  </span>
                ) : isClaimable ? (
                  <span className="inline-block w-full rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                    Siap Klaim
                  </span>
                ) : isDay7 ? (
                  <span className="inline-block w-full rounded-lg border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    Hadiah Puncak
                  </span>
                ) : (
                  <span className="inline-block w-full rounded-lg bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                    Berikutnya
                  </span>
                )}
              </div>
            </>
          );

          if (isClaimable) {
            return (
              <button
                key={day.dayIndex}
                type="button"
                disabled={isClaiming}
                onClick={handleClaim}
                data-calendar-day={day.dayIndex}
                className={`flex min-h-[112px] flex-col rounded-2xl border p-3 text-left transition hover:brightness-110 disabled:opacity-60 ${
                  isDay7 ? "col-span-2 sm:col-span-2 lg:col-span-1" : ""
                } ${cardClass}`}
              >
                {content}
              </button>
            );
          }

          return (
            <div
              key={day.dayIndex}
              data-calendar-day={day.dayIndex}
              className={`flex min-h-[112px] flex-col rounded-2xl border p-3 ${
                isDay7 ? "col-span-2 sm:col-span-2 lg:col-span-1" : ""
              } ${cardClass}`}
            >
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}
