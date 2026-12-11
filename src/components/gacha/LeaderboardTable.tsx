"use client";

import Link from "next/link";
import {
  Crown,
  ExternalLink,
  Flame,
  Layers,
  Lock,
  Medal,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import type { LeaderboardEntryDTO } from "@/lib/leaderboard";

export interface LeaderboardTableProps {
  entries: LeaderboardEntryDTO[];
  viewerEntry: LeaderboardEntryDTO | null;
  totalCatalogCards: number;
  totalRankedPlayers: number;
}

function getPodiumStyle(rank: number): {
  card: string;
  badge: string;
} {
  if (rank === 1) {
    return {
      card: "border-amber-400/50 bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-950",
      badge: "bg-amber-400 text-slate-950",
    };
  }
  if (rank === 2) {
    return {
      card: "border-slate-300/40 bg-gradient-to-br from-slate-400/15 via-slate-900 to-slate-950",
      badge: "bg-slate-300 text-slate-950",
    };
  }
  return {
    card: "border-orange-400/40 bg-gradient-to-br from-orange-500/15 via-slate-900 to-slate-950",
    badge: "bg-orange-400 text-slate-950",
  };
}

export function LeaderboardTable({
  entries,
  viewerEntry,
  totalCatalogCards,
  totalRankedPlayers,
}: LeaderboardTableProps) {
  const podium = entries.slice(0, 3);
  const catalogDenom = Math.max(totalCatalogCards, 1);

  if (entries.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-slate-900/75 p-10 text-center">
        <Trophy className="mx-auto mb-3 h-10 w-10 text-amber-300" />
        <h2 className="text-xl font-bold text-white">
          Belum Ada Kolektor di Peringkat
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Jadilah kolektor pertama yang mengisi peringkat dengan melakukan summon
          di halaman Gacha!
        </p>
        <Link
          href="/gacha"
          className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-5 py-2 text-xs font-bold text-white"
        >
          Mulai Summon
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Viewer Rank Banner */}
      {viewerEntry && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-400/40 bg-indigo-500/10 px-4 py-3.5 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-indigo-500 px-2.5 py-1 font-extrabold text-white">
              Peringkat Anda #{viewerEntry.rank}
            </span>
            <span className="text-slate-200">
              dari {totalRankedPlayers} kolektor ·{" "}
              <strong className="text-white">
                {viewerEntry.uniqueCards}/{catalogDenom}
              </strong>{" "}
              kartu unik ({viewerEntry.uniqueUr} UR · {viewerEntry.uniqueSsr} SSR)
            </span>
          </div>
          <Link
            href="/inventory"
            className="inline-flex min-h-[44px] items-center text-xs font-bold text-indigo-200 underline decoration-indigo-400 underline-offset-4 hover:text-white sm:min-h-[36px]"
          >
            Atur Profil Publik →
          </Link>
        </div>
      )}

      {/* Top 3 Podium */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        {podium.map((entry) => {
          const style = getPodiumStyle(entry.rank);
          const pct = Math.min(
            100,
            Math.round((entry.uniqueCards / catalogDenom) * 100)
          );
          return (
            <div
              key={entry.userId}
              className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 shadow-xl ${style.card}`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${style.badge}`}
                  >
                    <Medal className="h-3.5 w-3.5" />#{entry.rank}
                  </span>
                  {entry.isViewer && (
                    <span className="rounded-full border border-indigo-400/50 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                      Anda
                    </span>
                  )}
                </div>

                <h2 className="truncate text-lg font-extrabold text-white">
                  {entry.displayName}
                </h2>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1 font-bold text-white">
                    <Layers className="h-3.5 w-3.5 text-indigo-300" />
                    {entry.uniqueCards} ({pct}%)
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <Crown className="h-3.5 w-3.5" />
                    {entry.uniqueUr} UR
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Star className="h-3.5 w-3.5" />
                    {entry.uniqueSsr} SSR
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-xs text-slate-400">
                <span>{entry.totalCopies} total kartu</span>
                {entry.profileHref ? (
                  <Link
                    href={entry.profileHref}
                    className="inline-flex min-h-[44px] items-center gap-1 font-bold text-amber-300 hover:text-white sm:min-h-[36px]"
                  >
                    Showcase <ExternalLink className="h-3 w-3" />
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300">
                    <Lock className="h-3 w-3 text-slate-400" />
                    Profil Privat
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/75 lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/15 bg-slate-950/90 text-xs font-bold uppercase tracking-wider text-slate-200">
            <tr>
              <th className="px-4 py-3">Peringkat</th>
              <th className="px-4 py-3">Kolektor</th>
              <th className="px-4 py-3 text-right">Kartu Unik</th>
              <th className="px-4 py-3 text-right">UR</th>
              <th className="px-4 py-3 text-right">SSR</th>
              <th className="px-4 py-3 text-right">Total Salinan</th>
              <th className="px-4 py-3 text-right">Streak</th>
              <th className="px-4 py-3 text-right">Profil</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {entries.map((entry) => (
              <tr
                key={entry.userId}
                className={
                  entry.isViewer
                    ? "bg-indigo-500/10"
                    : "transition hover:bg-white/[0.03]"
                }
              >
                <td className="px-4 py-3 font-mono font-extrabold text-white">
                  #{entry.rank}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="max-w-[220px] truncate font-semibold text-white">
                      {entry.displayName}
                    </span>
                    {entry.isViewer && (
                      <span className="rounded-full border border-indigo-400/50 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                        Anda
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-bold text-white">
                  {entry.uniqueCards} / {catalogDenom}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-rose-300">
                  {entry.uniqueUr}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-amber-300">
                  {entry.uniqueSsr}
                </td>
                <td className="px-4 py-3 text-right text-slate-300">
                  {entry.totalCopies.toLocaleString("id-ID")}
                </td>
                <td className="px-4 py-3 text-right text-orange-300">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5" />
                    {entry.longestStreak}h
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {entry.profileHref ? (
                    <Link
                      href={entry.profileHref}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                    >
                      Lihat <ExternalLink className="h-3 w-3" />
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300">
                      <Lock className="h-3 w-3 text-slate-400" />
                      Profil Privat
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List (no horizontal overflow) */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:hidden">
        {entries.map((entry) => (
          <div
            key={entry.userId}
            className={`rounded-2xl border p-3.5 ${
              entry.isViewer
                ? "border-indigo-400/45 bg-indigo-500/10"
                : "border-white/10 bg-slate-900/75"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-sm font-extrabold text-amber-300">
                  #{entry.rank}
                </span>
                <span className="truncate text-sm font-bold text-white">
                  {entry.displayName}
                </span>
                {entry.isViewer && (
                  <span className="shrink-0 rounded-full border border-indigo-400/50 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                    Anda
                  </span>
                )}
              </div>
              {entry.profileHref ? (
                <Link
                  href={entry.profileHref}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                >
                  Showcase <ExternalLink className="h-3 w-3" />
                </Link>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300">
                  <Lock className="h-3 w-3 text-slate-400" />
                  Profil Privat
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
              <span className="font-semibold text-white">
                {entry.uniqueCards}/{catalogDenom} Unik
              </span>
              <span className="text-rose-300">{entry.uniqueUr} UR</span>
              <span className="text-amber-300">{entry.uniqueSsr} SSR</span>
              <span className="text-slate-400">{entry.totalCopies} salinan</span>
            </div>
          </div>
        ))}
      </div>
      {/* Compact Summary Footer Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/75 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-1">
          <p className="text-sm font-bold text-white">
            Total {totalRankedPlayers.toLocaleString("id-ID")} Kolektor
            Terperingkat
          </p>
          <p className="text-xs text-slate-300">
            Ingin naik peringkat atau memamerkan kartu UR/SSR favoritmu? Tambah
            koleksi lewat Gacha atau aktifkan Profil Publik Showcase di
            Inventaris.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <Link
            href="/gacha"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 via-rose-500 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow transition hover:brightness-110 sm:w-auto"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Tambah Koleksi
          </Link>
          <Link
            href="/inventory"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:bg-white/10 sm:w-auto"
          >
            <Layers className="h-3.5 w-3.5 text-indigo-300" />
            Aktifkan Profil Publik
          </Link>
        </div>
      </div>
    </div>
  );
}
