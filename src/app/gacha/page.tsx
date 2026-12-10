import { Suspense } from "react";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { RarityValue } from "@/lib/gacha-rates";
import { Navbar } from "@/components/ui/Navbar";
import { BannerView, type BannerViewProps } from "@/components/gacha/BannerView";

const FALLBACK_BANNER: BannerViewProps["banner"] = {
  id: "banner-beyond-journeys-end",
  title: "Beyond Journey's End — Frieren Rate Up",
  imageUrl: "/cards/banner-frieren.jpg",
  costPerPull: 160,
  cards: [
    {
      id: "card-frieren-ur",
      name: "Frieren",
      series: "Frieren: Beyond Journey's End",
      rarity: "UR",
      imageUrl: "/cards/frieren-ur.jpg",
      description:
        "Penyihir elf dari Party Pahlawan yang menjelajah untuk memahami hati manusia.",
      isLimited: true,
      isRateUp: true,
    },
    {
      id: "card-gojo-ur",
      name: "Satoru Gojo",
      series: "Jujutsu Kaisen",
      rarity: "UR",
      imageUrl: "/cards/gojo-ur.jpg",
      description: "Penyihir jujutsu terkuat pemilik Limitless dan Six Eyes.",
      isLimited: false,
      isRateUp: false,
    },
  ],
};

async function GachaContent() {
  const session = await getServerSession();
  const userId = session?.user?.id ?? null;

  let dbOffline = false;
  let userSummary: {
    name?: string | null;
    email?: string | null;
    coins: number;
  } | null = null;

  let bannerData = FALLBACK_BANNER;
  let pityCount = 0;
  let isGuaranteed = false;

  try {
    const activeBanner = await prisma.banner.findFirst({
      where: { isActive: true },
      orderBy: { startDate: "desc" },
      include: {
        cards: {
          include: { card: true },
        },
      },
    });

    if (activeBanner) {
      bannerData = {
        id: activeBanner.id,
        title: activeBanner.title,
        imageUrl: activeBanner.imageUrl,
        costPerPull: activeBanner.costPerPull,
        cards: activeBanner.cards.map((bc) => ({
          id: bc.card.id,
          name: bc.card.name,
          series: bc.card.series,
          rarity: bc.card.rarity as RarityValue,
          imageUrl: bc.card.imageUrl,
          description: bc.card.description,
          isLimited: bc.card.isLimited,
          isRateUp: bc.isRateUp,
        })),
      };

      if (userId) {
        const [user, pity] = await Promise.all([
          prisma.user.findUnique({
            where: { id: userId },
            select: { name: true, email: true, coins: true },
          }),
          prisma.pityTracker.findUnique({
            where: {
              userId_bannerId: {
                userId,
                bannerId: activeBanner.id,
              },
            },
          }),
        ]);

        if (user) {
          userSummary = user;
        }
        pityCount = pity?.pityCount ?? 0;
        isGuaranteed = pity?.isGuaranteed ?? false;
      }
    } else {
      dbOffline = true;
    }
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="flex-1">
        <BannerView
          banner={bannerData}
          initialCoins={userSummary?.coins ?? null}
          initialPityCount={pityCount}
          initialIsGuaranteed={isGuaranteed}
          isLoggedIn={Boolean(userId)}
          dbOffline={dbOffline}
        />
      </main>
    </>
  );
}

export default function GachaPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-14 animate-pulse rounded-2xl bg-slate-900" />
            <div className="mt-6 h-[460px] animate-pulse rounded-3xl bg-slate-900" />
          </div>
        }
      >
        <GachaContent />
      </Suspense>
    </div>
  );
}
