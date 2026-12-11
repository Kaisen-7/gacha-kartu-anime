"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Check,
  Copy,
  Sparkles,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { revokeSharedPullLink } from "@/actions/shared-pull";
import type { RarityValue } from "@/lib/gacha-rates";
import { formatWibDateTimeLabel } from "@/lib/pull-image";
import { soundManager } from "@/lib/sound";
import { CardPreviewModal, type CardPreviewData } from "./CardPreviewModal";
import { HoloCard } from "./HoloCard";

export interface SharedPullCardDTO {
  id: string;
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  description: string | null;
}

export interface SharedPullData {
  token: string;
  ownerDisplayName: string;
  bannerTitle: string;
  pulledAtIso: string;
  cards: SharedPullCardDTO[];
}

interface SharedPullViewProps {
  sharedPull: SharedPullData;
  isOwner: boolean;
}

export function SharedPullView({ sharedPull, isOwner }: SharedPullViewProps) {
  const router = useRouter();
  const [previewCard, setPreviewCard] = useState<CardPreviewData | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const wibTimeLabel = formatWibDateTimeLabel(sharedPull.pulledAtIso);

  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    soundManager.playClick();
    const url = `${window.location.origin}/pull/${sharedPull.token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setFeedback(null);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      soundManager.playError();
      setFeedback({
        type: "error",
        text: `Salin tautan secara manual: /pull/${sharedPull.token}`,
      });
    }
  }

  async function handleRevoke() {
    if (isRevoking) return;
    setIsRevoking(true);
    setFeedback(null);
    soundManager.playClick();
    try {
      const res = await revokeSharedPullLink(sharedPull.token);
      if (!res.ok) {
        soundManager.playError();
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setRevoked(true);
      setConfirmRevoke(false);
      router.refresh();
    } catch {
      soundManager.playError();
      setFeedback({
        type: "error",
        text: "Gagal mencabut tautan hasil pull.",
      });
    } finally {
      setIsRevoking(false);
    }
  }

  if (revoked) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-white/10 bg-slate-900/75 p-10 text-center">
        <Trash2 className="mb-3 h-10 w-10 text-amber-300" />
        <h1 className="text-xl font-bold text-white">
          Tautan Hasil Pull Telah Dicabut
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Tautan publik ini sudah tidak dapat diakses oleh pengguna lain.
        </p>
        <Link
          href="/gacha"
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
        >
          <Sparkles className="h-4 w-4" />
          Kembali ke Halaman Gacha
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900/95 to-indigo-950/75 p-4 shadow-2xl sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-200">
              <Sparkles className="h-3.5 w-3.5" />
              Hasil Summon Publik ({sharedPull.cards.length} Kartu)
            </div>
            <h1 className="break-words text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {sharedPull.bannerTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300 sm:text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <UserIcon className="h-4 w-4 text-indigo-300" />
                {sharedPull.ownerDisplayName}
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <CalendarClock className="h-4 w-4 text-amber-300" />
                {wibTimeLabel}
              </span>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              data-testid="shared-pull-copy-btn"
              onClick={handleCopyLink}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/15 sm:w-auto sm:text-sm"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  Tautan Disalin
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-sky-300" />
                  Salin Tautan
                </>
              )}
            </button>

            <Link
              href="/gacha"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110 sm:w-auto sm:text-sm"
            >
              <Sparkles className="h-4 w-4" />
              Coba Summon di AnimeCard Gacha
            </Link>
          </div>
        </div>

        {/* Owner Revoke Controls (Opsi A) */}
        {isOwner && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
            <p className="text-slate-400">
              Anda adalah pemilik hasil pull ini. Anda dapat mencabut tautan
              publik kapan saja.
            </p>
            {!confirmRevoke ? (
              <button
                type="button"
                data-testid="shared-pull-revoke-btn"
                onClick={() => {
                  soundManager.playClick();
                  setConfirmRevoke(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 font-bold text-rose-200 transition hover:bg-rose-500/25 sm:min-h-[38px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Cabut Tautan
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-rose-200">
                  Yakin cabut tautan ini?
                </span>
                <button
                  type="button"
                  data-testid="shared-pull-confirm-revoke-btn"
                  disabled={isRevoking}
                  onClick={handleRevoke}
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-rose-600 px-3.5 py-1.5 font-bold text-white transition hover:bg-rose-500 disabled:opacity-60 sm:min-h-[38px]"
                >
                  {isRevoking ? "Mencabut..." : "Ya, Cabut"}
                </button>
                <button
                  type="button"
                  disabled={isRevoking}
                  onClick={() => setConfirmRevoke(false)}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-slate-200 transition hover:bg-white/10 sm:min-h-[38px]"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs ${
              feedback.type === "success"
                ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                : "border-rose-400/40 bg-rose-500/10 text-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>

      {/* Cards Grid */}
      <section>
        <div
          className={`mx-auto grid gap-3.5 sm:gap-4 ${
            sharedPull.cards.length === 1
              ? "max-w-[260px] grid-cols-1"
              : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
          }`}
        >
          {sharedPull.cards.map((card, idx) => (
            <HoloCard
              key={`${card.id}-${idx}`}
              name={card.name}
              series={card.series}
              rarity={card.rarity}
              imageUrl={card.imageUrl}
              description={card.description}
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
                })
              }
            />
          ))}
        </div>
      </section>

      <CardPreviewModal
        card={previewCard}
        onClose={() => setPreviewCard(null)}
      />
    </div>
  );
}
