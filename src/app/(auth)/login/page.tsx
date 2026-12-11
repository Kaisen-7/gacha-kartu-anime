import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import { getAuthProviderStatus, getServerSession } from "@/lib/auth";
import { computeDailyLimitState } from "@/lib/daily-limit";
import { prisma } from "@/lib/prisma";
import { LoginCard, type LoginRedirectFrom } from "./LoginCard";

interface LoginPageProps {
  searchParams: Promise<{ from?: string }>;
}

function parseRedirectFrom(raw?: string): LoginRedirectFrom | null {
  if (raw === "missions" || raw === "inventory" || raw === "history") {
    return raw;
  }
  return null;
}

async function LoginContent({
  searchParams,
}: {
  searchParams: LoginPageProps["searchParams"];
}) {
  const [sp, session] = await Promise.all([searchParams, getServerSession()]);
  const { googleConfigured } = getAuthProviderStatus();
  const redirectFrom = parseRedirectFrom(sp.from);

  let userSummary: NavbarUserSummary | null = null;
  if (session?.user?.id) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          name: true,
          email: true,
          dailyPullDate: true,
          dailyPullsUsed: true,
          bonusPulls: true,
          dupePoints: true,
          currentStreak: true,
          longestStreak: true,
          lastStreakDate: true,
        },
      });
      if (user) {
        const limit = computeDailyLimitState({
          dailyPullDate: user.dailyPullDate,
          dailyPullsUsed: user.dailyPullsUsed,
          bonusPulls: user.bonusPulls,
          dupePoints: user.dupePoints,
          currentStreak: user.currentStreak,
          longestStreak: user.longestStreak,
          lastStreakDate: user.lastStreakDate,
        });
        userSummary = {
          name: user.name,
          email: user.email,
          dailyRemaining: limit.dailyRemaining,
          dailyLimit: limit.dailyLimit,
          bonusPulls: limit.bonusPulls,
          currentStreak: limit.currentStreak,
        };
      }
    } catch {
      userSummary = null;
    }
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-8 sm:py-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(244,63,94,0.18),_transparent_50%),radial-gradient(circle_at_bottom_right,_rgba(99,102,241,0.18),_transparent_45%)]" />

        <div className="relative z-10 mb-4 w-full max-w-md">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg text-sm font-medium text-slate-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
        </div>

        <div className="relative z-10 flex w-full justify-center">
          <LoginCard
            googleConfigured={googleConfigured}
            redirectFrom={redirectFrom}
          />
        </div>
      </main>
    </>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
            <div className="h-80 w-full max-w-md animate-pulse rounded-2xl border border-white/10 bg-slate-900/60" />
          </main>
        }
      >
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
