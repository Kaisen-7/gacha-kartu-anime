import { PrismaClient, Rarity } from "@prisma/client";

const prisma = new PrismaClient();

type SeedCard = {
  id: string;
  name: string;
  series: string;
  rarity: Rarity;
  imageUrl: string;
  description: string;
  isLimited: boolean;
  isRateUp: boolean;
};

const SEED_BANNER = {
  id: "banner-beyond-journeys-end",
  title: "Beyond Journey's End — Frieren Rate Up",
  imageUrl: "/cards/banner-frieren.jpg",
  costPerPull: 160,
  isActive: true,
};

const SEED_CARDS: SeedCard[] = [
  // UR (2 cards — 1 Rate Up)
  {
    id: "card-frieren-ur",
    name: "Frieren",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.UR,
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
    rarity: Rarity.UR,
    imageUrl: "/cards/gojo-ur.jpg",
    description:
      "Penyihir jujutsu terkuat pemilik Limitless dan Six Eyes.",
    isLimited: false,
    isRateUp: false,
  },

  // SSR (3 cards)
  {
    id: "card-jinwoo-ssr",
    name: "Sung Jinwoo",
    series: "Solo Leveling",
    rarity: Rarity.SSR,
    imageUrl: "/cards/jinwoo-ssr.jpg",
    description:
      "Shadow Monarch yang bangkit dari Hunter peringkat-E terlemah.",
    isLimited: false,
    isRateUp: false,
  },
  {
    id: "card-fern-ssr",
    name: "Fern",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.SSR,
    imageUrl: "/cards/fern-ssr.jpg",
    description:
      "Murid Frieren yang berbakat dengan pengendalian mana yang luar biasa cepat.",
    isLimited: false,
    isRateUp: false,
  },
  {
    id: "card-makima-ssr",
    name: "Makima",
    series: "Chainsaw Man",
    rarity: Rarity.SSR,
    imageUrl: "/cards/makima-ssr.jpg",
    description:
      "Pemimpin Divisi Khusus 4 Public Safety dengan aura kendali yang misterius.",
    isLimited: false,
    isRateUp: false,
  },

  // SR (4 cards)
  {
    id: "card-stark-sr",
    name: "Stark",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.SR,
    imageUrl: "/cards/stark-sr.jpg",
    description:
      "Vanguard berhati lembut murid Eisen yang mampu menebas naga dengan kapaknya.",
    isLimited: false,
    isRateUp: false,
  },
  {
    id: "card-megumi-sr",
    name: "Megumi Fushiguro",
    series: "Jujutsu Kaisen",
    rarity: Rarity.SR,
    imageUrl: "/cards/megumi-sr.jpg",
    description:
      "Penyihir jujutsu pengguna Ten Shadows Technique yang tenang dan taktis.",
    isLimited: false,
    isRateUp: false,
  },
  {
    id: "card-haein-sr",
    name: "Cha Hae-In",
    series: "Solo Leveling",
    rarity: Rarity.SR,
    imageUrl: "/cards/haein-sr.jpg",
    description:
      "Hunter Rank-S ahli pedang dan wakil ketua Hunters Guild.",
    isLimited: false,
    isRateUp: false,
  },
  {
    id: "card-power-sr",
    name: "Power",
    series: "Chainsaw Man",
    rarity: Rarity.SR,
    imageUrl: "/cards/power-sr.jpg",
    description:
      "Blood Fiend yang flamboyan dan penuh percaya diri dari Public Safety.",
    isLimited: false,
    isRateUp: false,
  },

  // R (3 cards)
  {
    id: "card-yuji-r",
    name: "Yuji Itadori",
    series: "Jujutsu Kaisen",
    rarity: Rarity.R,
    imageUrl: "/cards/yuji-r.jpg",
    description:
      "Petarung jarak dekat dengan kekuatan fisik luar biasa dan Black Flash.",
    isLimited: false,
    isRateUp: false,
  },
  {
    id: "card-denji-r",
    name: "Denji",
    series: "Chainsaw Man",
    rarity: Rarity.R,
    imageUrl: "/cards/denji-r.jpg",
    description:
      "Pemburu iblis berkekuatan Chainsaw Devil yang bertarung tanpa ragu.",
    isLimited: false,
    isRateUp: false,
  },
  {
    id: "card-jinho-r",
    name: "Yoo Jinho",
    series: "Solo Leveling",
    rarity: Rarity.R,
    imageUrl: "/cards/jinho-r.jpg",
    description:
      "Rekan setia Sung Jinwoo yang andal mengelola guild dan perlengkapan raid.",
    isLimited: false,
    isRateUp: false,
  },
];

async function main() {
  const banner = await prisma.banner.upsert({
    where: { id: SEED_BANNER.id },
    update: {
      title: SEED_BANNER.title,
      imageUrl: SEED_BANNER.imageUrl,
      costPerPull: SEED_BANNER.costPerPull,
      isActive: SEED_BANNER.isActive,
    },
    create: SEED_BANNER,
  });

  for (const item of SEED_CARDS) {
    const { isRateUp, ...cardData } = item;

    const card = await prisma.card.upsert({
      where: { id: cardData.id },
      update: {
        name: cardData.name,
        series: cardData.series,
        rarity: cardData.rarity,
        imageUrl: cardData.imageUrl,
        description: cardData.description,
        isLimited: cardData.isLimited,
      },
      create: cardData,
    });

    await prisma.bannerCard.upsert({
      where: {
        bannerId_cardId: {
          bannerId: banner.id,
          cardId: card.id,
        },
      },
      update: {
        isRateUp,
      },
      create: {
        bannerId: banner.id,
        cardId: card.id,
        isRateUp,
      },
    });
  }

  console.log(
    `Seed selesai: 1 banner (${banner.title}) dan ${SEED_CARDS.length} kartu.`
  );
}

main()
  .catch((err) => {
    console.error("Gagal menjalankan seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
