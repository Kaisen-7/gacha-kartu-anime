import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Flame,
  Layers,
  LogIn,
  Repeat2,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { getServerSession } from "@/lib/auth";
import {
  getRotationInfo,
  isEternalLegendsBanner,
} from "@/lib/banner-rotation";
import {
  buildActiveBannerWhere,
  buildUpcomingBannerWhere,
  formatBannerRemainingTime,
  formatBannerStartDateWib,
  formatBannerStartsIn,
} from "@/lib/banner-schedule";
import { computeDailyLimitState, getWibDateKey } from "@/lib/daily-limit";
import { evaluateLoginCalendarState } from "@/lib/login-calendar";
import { LoginBonusBanner } from "@/components/gacha/LoginBonusBanner";
import {
  DAILY_PULL_LIMIT,
  HARD_PITY,
  SOFT_PITY_START,
  STREAK_BONUS_PER_DAY,
  STREAK_MAX_BONUS_PULLS,
} from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";

const BANNER_OVERLAY_GRADIENT =
  "linear-gradient(to right, rgba(0,0,0,0.85), rgba(0,0,0,0.25) 55%, transparent), linear-gradient(to top, rgba(2,6,23,0.85), transparent 55%)";

interface HomeBannerSummary {
  id: string;
  title: string;
  imageUrl: string;
  endDateIso: string | null;
  remainingLabel: string | null;
  nextRotationLabel: string | null;
  rateUpNames: string[];
}

function HomeBannerCard({
  banner,
  group,
  imageSizes,
}: {
  banner: HomeBannerSummary;
  group: "event" | "permanent";
  imageSizes: string;
}) {
  const isEvent = group === "event";
  const displayTitle = banner.title.split("—")[0]?.trim() ?? banner.title;

  return (
    <div
      data-testid="home-banner-card"
      data-banner-group={group}
      className={`flex flex-col overflow-hidden rounded-2xl border bg-slate-900/85 shadow-lg transition ${
        isEvent
          ? "border-amber-400/25 hover:border-amber-400/50"
          : "border-white/10 hover:border-rose-400/40"
      }`}
    >
      <div
        data-testid="home-banner-image-wrap"
        className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-slate-950"
      >
        <Image
          src={banner.imageUrl}
          alt={banner.title}
          fill
          sizes={imageSizes}
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: BANNER_OVERLAY_GRADIENT }}
        />
        <div className="relative z-10 flex h-full max-w-[74%] flex-col justify-end p-3.5 sm:p-4">
          {isEvent ? (
            <span className="inline-flex max-w-full truncate self-start rounded-full border border-amber-300/45 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 backdrop-blur-sm">
              EVENT TERBATAS
              {banner.remainingLabel ? ` · ${banner.remainingLabel}` : ""}
            </span>
          ) : (
            <span className="inline-flex self-start rounded-full border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-200 backdrop-blur-sm">
              PERMANEN
            </span>
          )}
          <h4 className="mt-1.5 line-clamp-3 text-[13px] font-bold leading-snug text-white drop-shadow-sm sm:text-base">
            {displayTitle}
          </h4>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 p-3.5 sm:p-4">
        <div>
          <p className="line-clamp-2 text-xs font-medium text-amber-300/90">
            Rate Up:{" "}
            {banner.rateUpNames.length > 0
              ? banner.rateUpNames.join(", ")
              : "Standard"}
          </p>
          {banner.nextRotationLabel && (
            <p className="mt-1 text-[11px] text-slate-400">
              {banner.nextRotationLabel}
            </p>
          )}
        </div>
        <Link
          href={`/gacha?banner=${banner.id}`}
          aria-label={`Summon di banner ${displayTitle}`}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-4 text-sm font-bold text-white shadow-md shadow-rose-500/20 transition hover:brightness-110"
        >
          Summon di Banner Ini <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

async function HomeContent() {
  const session = await getServerSession();
  const userId = session?.user?.id ?? null;

  let userSummary: NavbarUserSummary | null = null;
  let activeBanners: HomeBannerSummary[] = [];
  let upcomingBanners: Array<{
    id: string;
    title: string;
    startDateIso: string;
    startDateWib: string;
    startsInLabel: string | null;
    rateUpNames: string[];
  }> = [];
  let seriesNames: string[] = [];
  let loginBonus: { dayIndex: number; rewardPulls: number } | null = null;
  let totalCardsCount = 120;
  const now = new Date();

  try {
    const [banners, scheduledBanners, cardCount, distinctSeries, user] =
      await Promise.all([
        prisma.banner.findMany({
          where: buildActiveBannerWhere(now),
          orderBy: [{ endDate: "asc" }, { startDate: "asc" }],
          select: {
            id: true,
            title: true,
            imageUrl: true,
            endDate: true,
            cards: {
              where: { isRateUp: true },
              select: {
                card: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        }),
        prisma.banner.findMany({
          where: buildUpcomingBannerWhere(now),
          orderBy: { startDate: "asc" },
          take: 2,
          select: {
            id: true,
            title: true,
            startDate: true,
            cards: {
              where: { isRateUp: true },
              select: {
                card: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        }),
        prisma.card.count(),
        prisma.card.findMany({
          select: { series: true },
          distinct: ["series"],
        }),
        userId
          ? prisma.user.findUnique({
              where: { id: userId },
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
                isAdmin: true,
              },
            })
          : Promise.resolve(null),
      ]);

    const rotationInfo = getRotationInfo(now);
    const featuredUrSet = new Set(rotationInfo.featuredIds);

    activeBanners = banners.map((b) => {
      const endDateIso = b.endDate ? b.endDate.toISOString() : null;
      const isEternal = isEternalLegendsBanner(b.id);
      const rateUpCards = isEternal
        ? b.cards.filter((bc) => featuredUrSet.has(bc.card.id))
        : b.cards;
      return {
        id: b.id,
        title: b.title,
        imageUrl: b.imageUrl,
        endDateIso,
        remainingLabel: endDateIso
          ? formatBannerRemainingTime(endDateIso, now)
          : null,
        nextRotationLabel: isEternal
          ? `Rotasi berikutnya: ${rotationInfo.nextRotationWibLabel}`
          : null,
        rateUpNames: rateUpCards.map((bc) => bc.card.name),
      };
    });
    upcomingBanners = scheduledBanners.map((b) => {
      const startDateIso = b.startDate.toISOString();
      return {
        id: b.id,
        title: b.title,
        startDateIso,
        startDateWib: formatBannerStartDateWib(startDateIso),
        startsInLabel: formatBannerStartsIn(startDateIso, now),
        rateUpNames: b.cards.map((bc) => bc.card.name),
      };
    });
    seriesNames = distinctSeries
      .map((s) => s.series)
      .sort((a, b) => a.localeCompare(b, "id-ID"));
    if (cardCount > 0) {
      totalCardsCount = cardCount;
    }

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
        isAdmin: user.isAdmin,
      };
    }
    if (userId) {
      const claims = await prisma.userLoginCalendarClaim.findMany({
        where: { userId },
        select: { cycleNumber: true, dayIndex: true, wibDateKey: true, rewardPulls: true },
      });
      const cal = evaluateLoginCalendarState(claims, getWibDateKey(now));
      if (cal.canClaimToday && cal.nextClaimDayIndex) {
        loginBonus = {
          dayIndex: cal.nextClaimDayIndex,
          rewardPulls: cal.nextClaimRewardPulls,
        };
      }
    }
  } catch {
    // Tetap tampilkan landing page bila DB belum terhubung/di-seed
  }

  const featuredBanner = activeBanners[0];
  const bannerCount = activeBanners.length > 0 ? activeBanners.length : 3;
  const eventBanners = activeBanners.filter((b) => b.endDateIso !== null);
  const permanentBanners = activeBanners.filter((b) => b.endDateIso === null);

  return (
    <>
      <Navbar user={userSummary} />
      <main className="relative flex-1 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(244,63,94,0.16),_transparent_45%),radial-gradient(circle_at_bottom_right,_rgba(99,102,241,0.18),_transparent_45%)]" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 lg:grid-cols-[1.2fr_1fr] lg:py-12">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              {totalCardsCount} Karakter HD · {bannerCount} Banner Aktif
            </span>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Gacha Kartu Anime & Koleksi Karakter Favoritmu
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              Nikmati kuota {DAILY_PULL_LIMIT} pull setiap hari (reset 00:00 WIB),
              konversi kartu duplikat menjadi Bonus Pull, bonus Streak Harian,
              serta sistem Soft Pity {SOFT_PITY_START} / Hard Pity {HARD_PITY}{" "}
              dengan kartu holografik 3D dua sisi.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href="/gacha"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 transition hover:brightness-110"
              >
                <Sparkles className="h-4 w-4" />
                Mulai Summon
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/inventory"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Layers className="h-4 w-4 text-indigo-300" />
                Lihat Inventaris
              </Link>

              {!userId && (
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-5 py-3 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
                >
                  <LogIn className="h-4 w-4" />
                  Masuk dengan Google
                </Link>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-slate-300 sm:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="inline-flex items-center gap-1 font-bold text-white">
                  <Ticket className="h-3.5 w-3.5 text-sky-400" />
                  Limit Harian
                </p>
                <p className="mt-1 text-sky-300">{DAILY_PULL_LIMIT} Pull / Hari</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="inline-flex items-center gap-1 font-bold text-white">
                  <Flame className="h-3.5 w-3.5 text-orange-400" />
                  Streak Harian
                </p>
                <p className="mt-1 text-orange-300">
                  +{STREAK_BONUS_PER_DAY} s/d +{STREAK_MAX_BONUS_PULLS} Pull
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="inline-flex items-center gap-1 font-bold text-white">
                  <Repeat2 className="h-3.5 w-3.5 text-amber-400" />
                  Duplikat
                </p>
                <p className="mt-1 text-amber-300">Jadi Bonus Pull</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <p className="inline-flex items-center gap-1 font-bold text-white">
                  <ShieldCheck className="h-3.5 w-3.5 text-rose-400" />
                  Hard Pity
                </p>
                <p className="mt-1 text-rose-300">Pull ke-{HARD_PITY} UR</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-4 shadow-2xl backdrop-blur sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
              {activeBanners.length > 0
                ? `${activeBanners.length} Banner Aktif Sekarang`
                : "Pratinjau Banner"}
            </p>

            <div className="relative mt-3 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-lg">
              <Image
                src={
                  featuredBanner?.imageUrl ??
                  "/cards/banner-eternal-legends.jpg"
                }
                alt={
                  featuredBanner?.title ??
                  "Eternal Legends — Featured UR Rotasi 3 Hari"
                }
                fill
                sizes="(max-width: 1024px) 100vw, 480px"
                loading="eager"
                fetchPriority="high"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ background: BANNER_OVERLAY_GRADIENT }}
              />
              <div className="relative z-10 flex h-full max-w-[74%] flex-col justify-end p-3.5 sm:p-4">
                {featuredBanner?.endDateIso ? (
                  <span className="inline-flex max-w-full truncate self-start rounded-full border border-amber-400/45 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 backdrop-blur-sm">
                    EVENT TERBATAS
                    {featuredBanner.remainingLabel
                      ? ` · ${featuredBanner.remainingLabel}`
                      : ""}
                  </span>
                ) : (
                  <span className="inline-flex self-start rounded-full border border-indigo-400/45 bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-200 backdrop-blur-sm">
                    PERMANEN
                  </span>
                )}
                <h2 className="mt-1.5 line-clamp-2 text-base font-bold leading-snug text-white drop-shadow-sm sm:text-xl">
                  {featuredBanner?.title ??
                    "Eternal Legends — Featured UR Rotasi 3 Hari"}
                </h2>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-sm text-slate-300">
              <p>
                {seriesNames.length > 0 ? (
                  <>
                    Koleksi {totalCardsCount} karakter HD dari{" "}
                    <strong className="text-white">
                      {seriesNames.length} seri anime
                    </strong>{" "}
                    ({seriesNames.join(", ")}).
                  </>
                ) : (
                  <>
                    Koleksi {totalCardsCount} karakter HD dari berbagai seri
                    anime populer (Frieren: Beyond Journey&apos;s End dan
                    lainnya).
                  </>
                )}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <p className="text-xs text-sky-300">
                  Gratis {DAILY_PULL_LIMIT} Pull/hari · Reset 00:00 WIB
                </p>
                <Link
                  href="/gacha"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-white underline decoration-rose-400 underline-offset-4 hover:text-rose-300 sm:min-h-[36px]"
                >
                  Pilih banner & summon <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {loginBonus && (
          <section aria-label="Bonus Login" className="relative mx-auto max-w-6xl px-4 pb-4">
            <LoginBonusBanner dayIndex={loginBonus.dayIndex} rewardPulls={loginBonus.rewardPulls} />
          </section>
        )}

        <section
          aria-label="Cara Bermain"
          className="relative mx-auto max-w-6xl px-4 pb-8"
        >
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:grid-cols-3 sm:p-5">
            {[
              ["1", "Pilih Banner", "Banner event terbatas atau Eternal Legends permanen."],
              ["2", "Summon Gratis", `${DAILY_PULL_LIMIT} pull gratis setiap hari, reset 00:00 WIB.`],
              ["3", "Koleksi & Pity", `UR dijamin paling lambat pull ke-${HARD_PITY} di tiap banner.`],
            ].map(([num, title, desc]) => (
              <div key={num} className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-sm font-extrabold text-white">
                  {num}
                </span>
                <div>
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {activeBanners.length > 0 && (
          <section
            aria-label="Banner Showcase"
            className="relative mx-auto max-w-6xl px-4 pb-10 lg:pb-12"
          >
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Banner Showcase
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                  {activeBanners.length} Banner Aktif Tersedia
                </h2>
              </div>
              <Link
                href="/gacha"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-rose-300 hover:text-rose-200 sm:min-h-[36px]"
              >
                Buka Halaman Gacha <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {eventBanners.length > 0 && (
              <div className="mb-6">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                    Banner Event Terbatas ({eventBanners.length})
                  </h3>
                </div>
                <div
                  className={`grid grid-cols-1 gap-4 ${
                    eventBanners.length > 1 ? "sm:grid-cols-2" : ""
                  }`}
                >
                  {eventBanners.map((banner) => (
                    <HomeBannerCard
                      key={banner.id}
                      banner={banner}
                      group="event"
                      imageSizes="(max-width: 640px) 100vw, 560px"
                    />
                  ))}
                </div>
              </div>
            )}

            {upcomingBanners.length > 0 && (
              <div
                data-testid="home-upcoming-strip"
                className="mb-6 rounded-2xl border border-indigo-400/25 bg-slate-900/75 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 shrink-0 text-indigo-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                      Jadwal Event Berikutnya
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Rotasi otomatis sesuai jadwal WIB
                  </span>
                </div>
                <div
                  className={`grid grid-cols-1 gap-3 ${
                    upcomingBanners.length > 1 ? "sm:grid-cols-2" : ""
                  }`}
                >
                  {upcomingBanners.map((banner) => (
                    <div
                      key={banner.id}
                      data-testid="home-upcoming-card"
                      className="flex min-w-0 flex-col justify-between gap-1.5 rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-200">
                          SEGERA HADIR
                        </span>
                        {banner.startsInLabel && (
                          <span className="text-xs font-semibold text-amber-300">
                            {banner.startsInLabel}
                          </span>
                        )}
                      </div>
                      <h4 className="truncate text-sm font-bold text-white">
                        {banner.title.split("—")[0]?.trim() ?? banner.title}
                      </h4>
                      <p className="truncate text-xs text-slate-400">
                        Mulai: {banner.startDateWib}
                        {banner.rateUpNames.length > 0
                          ? ` · Rate Up: ${banner.rateUpNames.join(", ")}`
                          : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {permanentBanners.length > 0 && (
              <div>
                {eventBanners.length > 0 && (
                  <div className="mb-3 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Banner Permanen ({permanentBanners.length})
                    </h3>
                  </div>
                )}
                <div
                  className={`grid gap-4 ${
                    permanentBanners.length === 1
                      ? "grid-cols-1 sm:max-w-lg"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {permanentBanners.map((banner) => (
                    <HomeBannerCard
                      key={banner.id}
                      banner={banner}
                      group="permanent"
                      imageSizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <div className="h-96 animate-pulse rounded-3xl bg-slate-900" />
          </div>
        }
      >
        <HomeContent />
      </Suspense>
    </div>
  );
}
