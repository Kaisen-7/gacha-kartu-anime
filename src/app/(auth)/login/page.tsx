import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthProviderStatus } from "@/lib/auth";
import { LoginCard } from "./LoginCard";

async function LoginContent() {
  const { googleConfigured, discordConfigured } = getAuthProviderStatus();
  return (
    <LoginCard
      googleConfigured={googleConfigured}
      discordConfigured={discordConfigured}
    />
  );
}

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-950 px-4 py-12 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(244,63,94,0.18),_transparent_50%),radial-gradient(circle_at_bottom_right,_rgba(99,102,241,0.18),_transparent_45%)]" />

      <div className="relative z-10 mb-6 w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
      </div>

      <div className="relative z-10 flex w-full justify-center">
        <Suspense
          fallback={
            <div className="h-80 w-full max-w-md animate-pulse rounded-2xl border border-white/10 bg-slate-900/60" />
          }
        >
          <LoginContent />
        </Suspense>
      </div>
    </main>
  );
}
