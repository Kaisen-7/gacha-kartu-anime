"use client";

import { useState } from "react";
import { AlertCircle, LogIn, Sparkles } from "lucide-react";
import { signIn } from "@/lib/auth-client";

interface LoginCardProps {
  googleConfigured: boolean;
  discordConfigured: boolean;
}

export function LoginCard({
  googleConfigured,
  discordConfigured,
}: LoginCardProps) {
  const [loadingProvider, setLoadingProvider] = useState<
    "google" | "discord" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleOAuthSignIn(provider: "google" | "discord") {
    setErrorMessage(null);
    const isConfigured =
      provider === "google" ? googleConfigured : discordConfigured;

    if (!isConfigured) {
      setErrorMessage(
        `Provider ${provider === "google" ? "Google" : "Discord"} belum dikonfigurasi di environment (.env.local).`
      );
      return;
    }

    setLoadingProvider(provider);
    try {
      const result = await signIn.social({
        provider,
        callbackURL: "/gacha",
      });
      if (result?.error) {
        setErrorMessage(
          result.error.message || "Gagal memulai proses masuk OAuth."
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menghubungi server autentikasi."
      );
    } finally {
      setLoadingProvider(null);
    }
  }

  const anyMissing = !googleConfigured || !discordConfigured;

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/80 p-8 shadow-2xl backdrop-blur-xl">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 shadow-lg shadow-rose-500/25">
          <Sparkles className="h-6 w-6 text-white" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Masuk ke Gacha Kartu Anime
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Masuk untuk menyimpan koleksi kartu, melacak pity banner, dan klaim
          koin harian.
        </p>
      </div>

      {anyMissing && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-300">
              Provider OAuth belum sepenuhnya dikonfigurasi
            </p>
            <p className="mt-1 text-amber-200/80">
              {!googleConfigured && !discordConfigured
                ? "GOOGLE_CLIENT_ID/SECRET dan DISCORD_CLIENT_ID/SECRET masih kosong di .env.local."
                : !googleConfigured
                  ? "GOOGLE_CLIENT_ID/SECRET masih kosong di .env.local."
                  : "DISCORD_CLIENT_ID/SECRET masih kosong di .env.local."}
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <p>{errorMessage}</p>
        </div>
      )}

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => handleOAuthSignIn("google")}
          disabled={loadingProvider !== null}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {loadingProvider === "google"
            ? "Menghubungkan ke Google..."
            : "Masuk dengan Google"}
        </button>

        <button
          type="button"
          onClick={() => handleOAuthSignIn("discord")}
          disabled={loadingProvider !== null}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-indigo-400/30 bg-[#5865F2] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {loadingProvider === "discord"
            ? "Menghubungkan ke Discord..."
            : "Masuk dengan Discord"}
        </button>
      </div>
    </div>
  );
}
