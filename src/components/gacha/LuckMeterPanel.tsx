"use client";

import { useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Info,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { LuckStatsResult, LuckVerdictTone } from "@/lib/luck-stats";

export interface LuckMeterPanelProps {
  stats: LuckStatsResult;
}

const VERDICT_TONE_CLASSES: Record<
  LuckVerdictTone,
  { badge: string; box: string }
> = {
  emerald: {
    badge: "border-emerald-400/50 bg-emerald-500/20 text-emerald-200",
    box: "border-emerald-400/35 bg-emerald-500/10",
  },
  cyan: {
    badge: "border-cyan-400/50 bg-cyan-500/20 text-cyan-200",
    box: "border-cyan-400/35 bg-cyan-500/10",
  },
  indigo: {
    badge: "border-indigo-400/50 bg-indigo-500/20 text-indigo-200",
    box: "border-indigo-400/35 bg-indigo-500/10",
  },
  amber: {
    badge: "border-amber-400/50 bg-amber-500/20 text-amber-200",
    box: "border-amber-400/35 bg-amber-500/10",
  },
  rose: {
    badge: "border-rose-400/50 bg-rose-500/20 text-rose-200",
    box: "border-rose-400/35 bg-rose-500/10",
  },
};

function formatPct(value: number, decimals = 2): string {
  return `${value.toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

function formatDelta(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export function LuckMeterPanel({ stats }: LuckMeterPanelProps) {
  const [expanded, setExpanded] = useState(true);

  if (stats.totalPulls === 0) {
    return null;
  }

  const verdictStyle = stats.verdict
    ? VERDICT_TONE_CLASSES[stats.verdict.tone]
    : null;

  return (
    <section
      aria-label="Meter Keberuntungan dan Statistik Personal"
      data-testid="luck-meter-panel"
      className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-indigo-950/50 p-4 shadow-xl sm:p-5"
    >
      {/* Header + Collapse Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
            <Activity className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
              Meter Keberuntungan &amp; Statistik Personal
            </h2>
            <p className="text-xs text-slate-400">
              Analisis dari {stats.totalPulls.toLocaleString("id-ID")} total
              summon Anda sepanjang waktu
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {stats.verdict && verdictStyle && (
            <span
              data-testid="luck-verdict-badge"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${verdictStyle.badge}`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              {stats.verdict.label}
            </span>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 sm:min-h-[36px]"
          >
            {expanded ? (
              <>
                Sembunyikan
                <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                Tampilkan
                <ChevronDown className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4">
          {/* Verdict Banner or Minimum-Sample Notice */}
          {stats.verdict && verdictStyle ? (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs text-slate-200 ${verdictStyle.box}`}
            >
              <span className="font-bold text-white">
                Predikat Anda ({stats.verdict.label}):
              </span>{" "}
              {stats.verdict.description}
            </div>
          ) : (
            <div
              data-testid="luck-min-sample-notice"
              className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
              <span>
                Lakukan minimal{" "}
                <strong className="text-white">
                  {stats.minPullsForVerdict} pull
                </strong>{" "}
                untuk membuka predikat keberuntungan (kurang{" "}
                <strong className="text-amber-300">
                  {stats.pullsNeededForVerdict} pull
                </strong>{" "}
                lagi agar sampel statistik lebih adil).
              </span>
            </div>
          )}

          {/* Core Rate & UR Distance Metrics */}
          <div className="grid gap-3 sm:grid-cols-3">
            {/* UR Rate Comparison */}
            <div className="rounded-xl border border-rose-400/25 bg-slate-950/65 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-rose-300">
                  <Crown className="h-3.5 w-3.5" />
                  Rate Aktual UR
                </span>
                <span className="text-[11px] text-slate-400">
                  Resmi {formatPct(stats.officialUrRatePct, 1)}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-xl font-extrabold text-white">
                  {formatPct(stats.actualUrRatePct, 2)}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                    stats.urRateDeltaPct >= 0
                      ? "text-emerald-300"
                      : "text-rose-300"
                  }`}
                >
                  {stats.urRateDeltaPct >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" />
                  )}
                  {formatDelta(stats.urRateDeltaPct)}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                Rate dasar resmi 0,3% belum termasuk lonjakan Soft Pity (120)
                &amp; Hard Pity (150).
              </p>
            </div>

            {/* SSR Rate Comparison */}
            <div className="rounded-xl border border-amber-400/25 bg-slate-950/65 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                  <Star className="h-3.5 w-3.5" />
                  Rate Aktual SSR
                </span>
                <span className="text-[11px] text-slate-400">
                  Resmi {formatPct(stats.officialSsrRatePct, 1)}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-xl font-extrabold text-white">
                  {formatPct(stats.actualSsrRatePct, 2)}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                    stats.ssrRateDeltaPct >= 0
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {stats.ssrRateDeltaPct >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" />
                  )}
                  {formatDelta(stats.ssrRateDeltaPct)}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                {stats.ssrCount.toLocaleString("id-ID")} kartu SSR diperoleh
                dari {stats.totalPulls.toLocaleString("id-ID")} summon.
              </p>
            </div>

            {/* Average Pulls Between UR */}
            <div className="rounded-xl border border-indigo-400/25 bg-slate-950/65 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-indigo-300">
                  <Flame className="h-3.5 w-3.5" />
                  Rata-rata Jarak UR
                </span>
                <span className="text-[11px] text-slate-400">
                  {stats.urCount} UR
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-xl font-extrabold text-white">
                  {stats.avgPullsPerUr !== null
                    ? `${stats.avgPullsPerUr.toLocaleString("id-ID", {
                        maximumFractionDigits: 1,
                      })} pull`
                    : "Belum ada UR"}
                </span>
                {stats.fastestUrGap !== null && (
                  <span className="text-[11px] font-semibold text-cyan-300">
                    Tercepat: {stats.fastestUrGap} pull
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                {stats.urCount > 0
                  ? `Jarak sejak UR terakhir: ${stats.pullsSinceLastUr.toLocaleString("id-ID")} pull.`
                  : `${stats.pullsSinceLastUr.toLocaleString("id-ID")} pull sejauh ini menuju UR pertama Anda.`}
              </p>
            </div>
          </div>

          {/* Most Pulled Series & Banners */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-slate-950/55 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Seri Paling Sering Diperoleh
              </p>
              {stats.topSeries.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Belum ada data.</p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {stats.topSeries.map((item, idx) => (
                    <li
                      key={item.series}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 font-mono text-[10px] font-bold text-amber-300">
                          {idx + 1}
                        </span>
                        <span className="truncate font-semibold text-slate-100">
                          {item.series}
                        </span>
                      </span>
                      <span className="shrink-0 text-slate-300">
                        <strong className="text-white">
                          {item.count.toLocaleString("id-ID")}
                        </strong>{" "}
                        ({formatPct(item.pct, 1)})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/55 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Banner Paling Sering Di-Pull
              </p>
              {stats.topBanners.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Belum ada data.</p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {stats.topBanners.map((item, idx) => (
                    <li
                      key={item.bannerId}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 font-mono text-[10px] font-bold text-indigo-300">
                          {idx + 1}
                        </span>
                        <span className="truncate font-semibold text-slate-100">
                          {item.bannerTitle}
                        </span>
                      </span>
                      <span className="shrink-0 text-slate-300">
                        <strong className="text-white">
                          {item.count.toLocaleString("id-ID")}
                        </strong>{" "}
                        ({formatPct(item.pct, 1)})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
