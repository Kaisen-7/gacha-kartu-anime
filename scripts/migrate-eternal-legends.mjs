// Migrasi: gabung 5 banner permanen -> banner-eternal-legends.
// Backup dulu, buat banner + pool, gabung pity/spark (nilai tertinggi), nonaktifkan banner lama.
import { PrismaClient } from "@prisma/client";
import { writeFileSync } from "node:fs";

const prisma = new PrismaClient();
const OLD = [
  "banner-beyond-journeys-end",
  "banner-cursed-domain",
  "banner-grand-legends",
  "banner-shonen-legends",
  "banner-unbound-heroes",
];
const NEW_ID = "banner-eternal-legends";
const UR12 = [
  "card-frieren-ur", "card-gojo-ur", "card-sukuna-ur", "card-levi-ur",
  "card-luffy-ur", "card-naruto-ur", "card-goku-ur", "card-tanjiro-ur",
  "card-ichigo-ur", "card-saitama-ur", "card-gon-ur", "card-asta-ur",
];
const EXCLUSIVE = [
  "card-deku-ur", "card-edward-ur", "card-shoyo-ur", "card-mob-ur",
  "card-frieren-xmas-ur", "card-yor-xmas-ur", "card-fern-xmas-ssr", "card-gojo-xmas-ssr",
];

async function main() {
  const [banners, pities] = await Promise.all([
    prisma.banner.findMany({ where: { id: { in: [...OLD, NEW_ID] } } }),
    prisma.pityTracker.findMany({ where: { bannerId: { in: [...OLD, NEW_ID] } } }),
  ]);
  const backupPath = `/home/hatch/workspace/exports/gacha-neon-backup-pre-eternal.json`;
  writeFileSync(backupPath, JSON.stringify({ banners, pities }, null, 1));
  console.log("backup:", backupPath, "banners", banners.length, "pities", pities.length);

  await prisma.banner.upsert({
    where: { id: NEW_ID },
    update: {
      title: "Eternal Legends — Featured UR Rotasi 3 Hari",
      imageUrl: "/cards/banner-eternal-legends.jpg",
      isActive: true,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: null,
    },
    create: {
      id: NEW_ID,
      title: "Eternal Legends — Featured UR Rotasi 3 Hari",
      imageUrl: "/cards/banner-eternal-legends.jpg",
      isActive: true,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: null,
    },
  });

  const cards = await prisma.card.findMany({
    where: { id: { notIn: EXCLUSIVE } },
    select: { id: true },
  });
  for (const c of cards) {
    await prisma.bannerCard.upsert({
      where: { bannerId_cardId: { bannerId: NEW_ID, cardId: c.id } },
      update: { isRateUp: UR12.includes(c.id) },
      create: { bannerId: NEW_ID, cardId: c.id, isRateUp: UR12.includes(c.id) },
    });
  }
  console.log("pool eternal:", cards.length);

  // Gabung pity/spark per user: pity tertinggi (beserta guaranteed-nya), spark tertinggi (beserta target-nya)
  const byUser = new Map();
  for (const p of pities) {
    const arr = byUser.get(p.userId) ?? [];
    arr.push(p);
    byUser.set(p.userId, arr);
  }
  let merged = 0;
  for (const [userId, arr] of byUser) {
    const bestPity = [...arr].sort((a, b) => b.pityCount - a.pityCount)[0];
    const bestSpark = [...arr].sort((a, b) => b.sparkPoints - a.sparkPoints)[0];
    await prisma.pityTracker.upsert({
      where: { userId_bannerId: { userId, bannerId: NEW_ID } },
      update: {
        pityCount: bestPity.pityCount,
        isGuaranteed: bestPity.isGuaranteed,
        sparkPoints: bestSpark.sparkPoints,
        sparkTargetCardId: bestSpark.sparkTargetCardId,
      },
      create: {
        userId,
        bannerId: NEW_ID,
        pityCount: bestPity.pityCount,
        isGuaranteed: bestPity.isGuaranteed,
        sparkPoints: bestSpark.sparkPoints,
        sparkTargetCardId: bestSpark.sparkTargetCardId,
      },
    });
    merged += 1;
  }
  console.log("pity digabung untuk user:", merged);

  const off = await prisma.banner.updateMany({
    where: { id: { in: OLD } },
    data: { isActive: false },
  });
  console.log("banner lama dinonaktifkan:", off.count);

  const active = await prisma.banner.findMany({
    where: { isActive: true },
    select: { id: true, title: true, endDate: true },
    orderBy: { startDate: "asc" },
  });
  console.log("banner aktif:", JSON.stringify(active, null, 1));
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
