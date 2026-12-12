import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, UserX } from "lucide-react";
import { FollowButton } from "@/components/gacha/FollowButton";
import {
  PublicProfileView,
  type PublicProfileData,
  type ShowcaseCardDTO,
} from "@/components/gacha/PublicProfileView";
import { Navbar, type NavbarUserSummary } from "@/components/ui/Navbar";
import { getServerSession } from "@/lib/auth";
import { buildActiveBannerWhere } from "@/lib/banner-schedule";
import { computeDailyLimitState } from "@/lib/daily-limit";
import { getProfileFollowMeta } from "@/lib/follow";
import type { RarityValue } from "@/lib/gacha-rates";
import { prisma } from "@/lib/prisma";
import {
  evaluateSeriesSets,
  extractCompletedSeriesBadges,
} from "@/lib/series-sets";

interface ProfilePageProps {
  params: Promise<{ id: string }>;
}

async function ProfileContent({
  params,
}: {
  params: ProfilePageProps["params"];
}) {
  const { id } = await params;
  const session = await getServerSession();
  const viewerId = session?.user?.id ?? null;
  const now = new Date();

  let viewerSummary: NavbarUserSummary | null = null;
  let notFound = false;
  let isPrivateBlocked = false;
  let isOwner = false;
  let isFollowingTarget = false;
  let privateTargetId: string | null = null;
  let profileData: PublicProfileData | null = null;
  let dbOffline = false;

  try {
    const [viewerUser, targetUser, totalCatalogCards] = await Promise.all([
      viewerId
        ? prisma.user.findUnique({
            where: { id: viewerId },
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
          })
        : Promise.resolve(null),
      prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          image: true,
          isProfilePublic: true,
          showcaseCardIds: true,
          profileBio: true,
          longestStreak: true,
        },
      }),
      prisma.card.count(),
    ]);

    if (viewerUser) {
      const limit = computeDailyLimitState({
        dailyPullDate: viewerUser.dailyPullDate,
        dailyPullsUsed: viewerUser.dailyPullsUsed,
        bonusPulls: viewerUser.bonusPulls,
        dupePoints: viewerUser.dupePoints,
        currentStreak: viewerUser.currentStreak,
        longestStreak: viewerUser.longestStreak,
        lastStreakDate: viewerUser.lastStreakDate,
      });
      viewerSummary = {
        name: viewerUser.name,
        email: viewerUser.email,
        dailyRemaining: limit.dailyRemaining,
        dailyLimit: limit.dailyLimit,
        bonusPulls: limit.bonusPulls,
        currentStreak: limit.currentStreak,
      };
    }

    if (!targetUser) {
      notFound = true;
    } else {
      isOwner = viewerId === targetUser.id;
      if (!targetUser.isProfilePublic && !isOwner) {
        isPrivateBlocked = true;
        privateTargetId = targetUser.id;
        if (viewerId) {
          const existingFollow = await prisma.userFollow.findUnique({
            where: {
              followerId_followingId: {
                followerId: viewerId,
                followingId: targetUser.id,
              },
            },
            select: { id: true },
          });
          isFollowingTarget = Boolean(existingFollow);
        }
      } else {
        const [
          ownedCards,
          catalogCards,
          seriesClaims,
          activeBannerCards,
          followMeta,
        ] = await Promise.all([
          prisma.userCard.findMany({
            where: { userId: targetUser.id },
            include: { card: true },
          }),
          prisma.card.findMany({
            select: {
              id: true,
              series: true,
              rarity: true,
              isLimited: true,
            },
          }),
          prisma.userSeriesSetClaim.findMany({
            where: { userId: targetUser.id },
            select: { seriesName: true },
          }),
          prisma.bannerCard.findMany({
            where: { banner: buildActiveBannerWhere(now) },
            select: { cardId: true },
          }),
          getProfileFollowMeta(viewerId, targetUser.id),
        ]);

        isFollowingTarget = followMeta.isFollowing;

        const evaluatedSets = evaluateSeriesSets(
          catalogCards.map((c) => ({
            id: c.id,
            series: c.series,
            rarity: c.rarity as RarityValue,
            isLimited: c.isLimited,
          })),
          ownedCards.map((uc) => uc.cardId),
          seriesClaims.map((c) => c.seriesName),
          activeBannerCards.map((b) => b.cardId)
        );
        const completedSeriesBadges =
          extractCompletedSeriesBadges(evaluatedSets);

        let uniqueUr = 0;
        let uniqueSsr = 0;
        let totalCopies = 0;
        const ownedByCardId = new Map<string, ShowcaseCardDTO>();

        for (const uc of ownedCards) {
          totalCopies += uc.quantity;
          if (uc.card.rarity === "UR") uniqueUr += 1;
          if (uc.card.rarity === "SSR") uniqueSsr += 1;
          ownedByCardId.set(uc.cardId, {
            id: uc.card.id,
            name: uc.card.name,
            series: uc.card.series,
            rarity: uc.card.rarity as RarityValue,
            imageUrl: uc.card.imageUrl,
            description: uc.card.description,
            quantity: uc.quantity,
          });
        }

        const showcaseCards: ShowcaseCardDTO[] = [];
        for (const cardId of targetUser.showcaseCardIds) {
          const item = ownedByCardId.get(cardId);
          if (item) showcaseCards.push(item);
        }

        const cleanName = targetUser.name?.trim();
        profileData = {
          id: targetUser.id,
          displayName:
            cleanName && cleanName.length > 0
              ? cleanName
              : `Kolektor #${targetUser.id.slice(-4).toUpperCase()}`,
          image: targetUser.image,
          isProfilePublic: targetUser.isProfilePublic,
          profileBio: targetUser.profileBio,
          longestStreak: targetUser.longestStreak,
          followerCount: followMeta.followerCount,
          stats: {
            uniqueCards: ownedCards.length,
            totalCatalogCards: Math.max(totalCatalogCards, 1),
            uniqueUr,
            uniqueSsr,
            totalCopies,
          },
          showcaseCards,
          completedSeriesBadges,
        };
      }
    }
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={viewerSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-5">
          <Link
            href="/leaderboard"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-white sm:min-h-[38px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Lihat Peringkat Kolektor
          </Link>
        </div>

        {dbOffline ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <p>
              Koneksi ke server sedang sibuk. Silakan muat ulang halaman
              beberapa saat lagi untuk melihat profil kolektor.
            </p>
            <a
              href={`/profile/${encodeURIComponent(id)}`}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-amber-300/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 sm:min-h-[38px]"
            >
              Muat Ulang
            </a>
          </div>
        ) : notFound ? (
          <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-white/10 bg-slate-900/75 p-10 text-center">
            <UserX className="mb-3 h-10 w-10 text-slate-400" />
            <h1 className="text-xl font-bold text-white">
              Profil Tidak Ditemukan
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Akun kolektor yang Anda cari tidak tersedia.
            </p>
          </div>
        ) : isPrivateBlocked ? (
          <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-white/10 bg-slate-900/75 p-10 text-center">
            <Lock className="mb-3 h-10 w-10 text-amber-300" />
            <h1 className="text-xl font-bold text-white">
              Profil Bersifat Privat
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Pemilik akun ini belum mengaktifkan mode Profil Publik.
            </p>
            {privateTargetId && isFollowingTarget && (
              <div className="mt-5">
                <FollowButton
                  targetUserId={privateTargetId}
                  initialIsFollowing={true}
                  unfollowOnly={true}
                />
              </div>
            )}
          </div>
        ) : profileData ? (
          <PublicProfileView
            profile={profileData}
            isOwner={isOwner}
            canFollow={Boolean(
              viewerId && !isOwner && profileData.isProfilePublic
            )}
            initialIsFollowing={isFollowingTarget}
          />
        ) : null}
      </main>
    </>
  );
}

export default function ProfilePage({ params }: ProfilePageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-44 animate-pulse rounded-3xl bg-slate-900" />
            <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
            </div>
          </div>
        }
      >
        <ProfileContent params={params} />
      </Suspense>
    </div>
  );
}
