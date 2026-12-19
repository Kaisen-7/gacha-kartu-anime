import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

/**
 * Semua banner aktif-flag + pool kartunya di-cache 60 detik: pool jarang
 * berubah, sedangkan query include semua kartu adalah bagian termahal
 * halaman gacha. Status aktif/mendatang tetap dievaluasi per request dari
 * startDate/endDate, jadi jadwal event tidak bergeser oleh cache.
 */
const getAllBannersCached = unstable_cache(
  async () =>
    prisma.banner.findMany({
      where: { isActive: true },
      orderBy: [{ endDate: "asc" }, { startDate: "asc" }],
      select: {
        id: true,
        title: true,
        imageUrl: true,
        startDate: true,
        endDate: true,
        cards: {
          select: {
            isRateUp: true,
            card: {
              select: {
                id: true,
                name: true,
                series: true,
                rarity: true,
                imageUrl: true,
                description: true,
                isLimited: true,
              },
            },
          },
        },
      },
    }),
  ["gacha-banners-all"],
  { revalidate: 60 }
);

export async function getCachedBanners(now: Date) {
  const all = await getAllBannersCached();
  const activeBanners = all.filter(
    (b) =>
      new Date(b.startDate) <= now &&
      (b.endDate === null || new Date(b.endDate) > now)
  );
  const upcomingBanners = all
    .filter((b) => new Date(b.startDate) > now)
    .sort(
      (a, b) =>
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    )
    .slice(0, 2)
    .map((b) => ({
      ...b,
      cards: b.cards.filter((c) => c.isRateUp),
    }));
  return { activeBanners, upcomingBanners };
}

/** Data publik beranda (banner ringkas + jumlah kartu + seri), cache 60 detik. */
export const getCachedHomeData = unstable_cache(
  async () => {
    const [banners, cardCount, distinctSeries] = await Promise.all([
      prisma.banner.findMany({
        where: { isActive: true },
        orderBy: [{ endDate: "asc" }, { startDate: "asc" }],
        select: {
          id: true,
          title: true,
          imageUrl: true,
          startDate: true,
          endDate: true,
          cards: {
            where: { isRateUp: true },
            select: { card: { select: { id: true, name: true } } },
          },
        },
      }),
      prisma.card.count(),
      prisma.card.findMany({ select: { series: true }, distinct: ["series"] }),
    ]);
    return { banners, cardCount, distinctSeries };
  },
  ["gacha-home-data"],
  { revalidate: 60 }
);
