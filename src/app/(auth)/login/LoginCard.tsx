"use client";

import { useState } from "react";
import { AlertCircle, Info, Sparkles } from "lucide-react";
import { signIn } from "@/lib/auth-client";

export type LoginRedirectFrom = "missions" | "inventory" | "history";

interface LoginCardProps {
  googleConfigured: boolean;
  redirectFrom?: LoginRedirectFrom | null;
}

const REDIRECT_CONFIG: Record<
  LoginRedirectFrom,
  { callbackURL: string; title: string; description: string }
> = {
  missions: {
    callbackURL: "/missions",
    title: "Akses Halaman Misi",
    description:
      "Masuk untuk melihat Misi Harian & Achievement serta mengklaim Bonus Pull.",
  },
  inventory: {
    callbackURL: "/inventory",
    title: "Akses Inventaris Koleksi",
    description:
      "Masuk untuk melihat koleksi kartu anime Anda, progres seri, dan mengatur Profil Publik Showcase.",
  },
  history: {
    callbackURL: "/history",
    title: "Akses Riwayat Pull",
    description:
      "Masuk untuk melihat catatan kronologis summon dan statistik perolehan kartu Anda.",
  },
};

function GoogleLogoSvg() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M17.64 9.2045c0-.6381-.0573-1.2518-.1636-1.8409H9v3.4814h4.8436c-.2086 1.125-.8427 2.0782-1.7959 2.7164v2.2581h2.9087c1.7018-1.5668 2.6836-3.874 2.6836-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.4673-.806 5.9564-2.1805l-2.9087-2.2581c-.8059.54-1.8368.859-3.0477.859-2.344 0-4.3282-1.5831-5.036-3.7104H.9574v2.3318C2.4382 15.9832 5.4818 18 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71c-.18-.54-.2822-1.1168-.2822-1.71s.1023-1.17.2823-1.71V4.9582H.9573A8.9965 8.9965 0 0 0 0 9c0 1.4523.3477 2.8268.9573 4.0418L3.964 10.71z"
      />
      <path
        fill="#EA4335"
        d="M9 3.5795c1.3214 0 2.5077.4541 3.4405 1.346l2.5813-2.5814C13.4632.8918 11.426 0 9 0 5.4818 0 2.4382 2.0168.9573 4.9582L3.964 7.29C4.6718 5.1627 6.6559 3.5795 9 3.5795z"
      />
    </svg>
  );
}

export function LoginCard({
  googleConfigured,
  redirectFrom = null,
}: LoginCardProps) {
  const [loadingProvider, setLoadingProvider] = useState<"google" | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const redirectInfo = redirectFrom ? REDIRECT_CONFIG[redirectFrom] : null;
  const callbackURL = redirectInfo?.callbackURL ?? "/gacha";

  async function handleOAuthSignIn(provider: "google") {
    setErrorMessage(null);
    const isConfigured = googleConfigured;

    if (!isConfigured) {
      setErrorMessage(
        "Layanan masuk Google sedang belum tersedia. Silakan coba lagi nanti."
      );
      return;
    }

    setLoadingProvider(provider);
    try {
      const result = await signIn.social({
        provider,
        callbackURL,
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

  const anyMissing = !googleConfigured;

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/85 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
      {redirectInfo && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-sky-400/35 bg-sky-500/10 p-3.5 text-xs text-sky-100"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <div>
            <p className="font-bold text-white">{redirectInfo.title}</p>
            <p className="mt-0.5 leading-relaxed text-sky-100/90">
              {redirectInfo.description}
            </p>
          </div>
        </div>
      )}

      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 shadow-lg shadow-rose-500/25">
          <Sparkles className="h-6 w-6 text-white" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Masuk ke Gacha Kartu Anime
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          Masuk untuk menyimpan koleksi kartu, melacak pity multi-banner,
          mendapatkan kuota 100 pull/hari, streak harian, dan konversi duplikat.
        </p>
      </div>

      {anyMissing && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-300">
              Provider masuk Google belum aktif
            </p>
            <p className="mt-1 text-amber-200/80">
              Konfigurasi OAuth Google belum tersedia di server ini.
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
          className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-md transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GoogleLogoSvg />
          <span>
            {loadingProvider === "google"
              ? "Menghubungkan ke Google..."
              : "Masuk dengan Google"}
          </span>
        </button>
      </div>
    </div>
  );
}
