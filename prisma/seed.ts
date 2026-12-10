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
};

type SeedBanner = {
  id: string;
  title: string;
  imageUrl: string;
  isActive: boolean;
  startDate: Date;
  rateUpCardIds: string[];
};

const SEED_BANNERS: SeedBanner[] = [
  {
    id: "banner-beyond-journeys-end",
    title: "Beyond Journey's End — Frieren Rate Up",
    imageUrl: "/cards/banner-frieren.jpg",
    isActive: true,
    startDate: new Date("2026-01-01T00:00:00.000Z"),
    rateUpCardIds: ["card-frieren-ur"],
  },
  {
    id: "banner-cursed-domain",
    title: "Cursed Domain — Gojo & Sukuna Rate Up",
    imageUrl: "/cards/banner-cursed-domain.jpg",
    isActive: true,
    startDate: new Date("2026-02-01T00:00:00.000Z"),
    rateUpCardIds: ["card-gojo-ur", "card-sukuna-ur"],
  },
  {
    id: "banner-grand-legends",
    title: "Grand Legends — Luffy, Levi & Tanjiro Rate Up",
    imageUrl: "/cards/banner-grand-legends.jpg",
    isActive: true,
    startDate: new Date("2026-03-01T00:00:00.000Z"),
    rateUpCardIds: ["card-luffy-ur", "card-levi-ur", "card-tanjiro-ur"],
  },
];

const SEED_CARDS: SeedCard[] = [
  // UR (6 cards)
  {
    id: "card-frieren-ur",
    name: "Frieren",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.UR,
    imageUrl: "/cards/frieren-ur.jpg",
    description:
      "Penyihir elf dari Party Pahlawan yang menjelajah untuk memahami hati manusia.",
    isLimited: true,
  },
  {
    id: "card-gojo-ur",
    name: "Satoru Gojo",
    series: "Jujutsu Kaisen",
    rarity: Rarity.UR,
    imageUrl: "/cards/gojo-ur.jpg",
    description:
      "Penyihir jujutsu terkuat pemilik Limitless dan Six Eyes.",
    isLimited: true,
  },
  {
    id: "card-sukuna-ur",
    name: "Ryomen Sukuna",
    series: "Jujutsu Kaisen",
    rarity: Rarity.UR,
    imageUrl: "/cards/sukuna-ur.jpg",
    description:
      "Raja Kutukan legendaris dengan Malevolent Shrine yang menghancurkan segalanya.",
    isLimited: true,
  },
  {
    id: "card-levi-ur",
    name: "Levi Ackerman",
    series: "Attack on Titan",
    rarity: Rarity.UR,
    imageUrl: "/cards/levi-ur.jpg",
    description:
      "Kapten Pasukan Pengintai dan prajurit terkuat umat manusia dengan manuver ODM kilat.",
    isLimited: true,
  },
  {
    id: "card-tanjiro-ur",
    name: "Tanjiro Kamado",
    series: "Demon Slayer",
    rarity: Rarity.UR,
    imageUrl: "/cards/tanjiro-ur.jpg",
    description:
      "Pemburu iblis berhati hangat pewaris Hinokami Kagura dan Pernapasan Air.",
    isLimited: true,
  },
  {
    id: "card-luffy-ur",
    name: "Monkey D. Luffy",
    series: "One Piece",
    rarity: Rarity.UR,
    imageUrl: "/cards/luffy-ur.jpg",
    description:
      "Kapten Bajak Laut Topi Jerami yang bertarung menuju puncak Raja Bajak Laut.",
    isLimited: true,
  },

  // SSR (10 cards)
  {
    id: "card-jinwoo-ssr",
    name: "Sung Jinwoo",
    series: "Solo Leveling",
    rarity: Rarity.SSR,
    imageUrl: "/cards/jinwoo-ssr.jpg",
    description:
      "Shadow Monarch yang bangkit dari Hunter peringkat-E terlemah.",
    isLimited: false,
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
  },
  {
    id: "card-himmel-ssr",
    name: "Himmel",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.SSR,
    imageUrl: "/cards/himmel-ssr.jpg",
    description:
      "Pahlawan pemberani yang memimpin perjalanan sepuluh tahun menaklukkan Raja Iblis.",
    isLimited: false,
  },
  {
    id: "card-yuta-ssr",
    name: "Yuta Okkotsu",
    series: "Jujutsu Kaisen",
    rarity: Rarity.SSR,
    imageUrl: "/cards/yuta-ssr.jpg",
    description:
      "Penyihir Kelas Khusus dengan cadangan energi kutukan raksasa dan Rika.",
    isLimited: false,
  },
  {
    id: "card-mikasa-ssr",
    name: "Mikasa Ackerman",
    series: "Attack on Titan",
    rarity: Rarity.SSR,
    imageUrl: "/cards/mikasa-ssr.jpg",
    description:
      "Prajurit elit Pasukan Pengintai dengan ketangguhan insting tempur luar biasa.",
    isLimited: false,
  },
  {
    id: "card-rengoku-ssr",
    name: "Kyojuro Rengoku",
    series: "Demon Slayer",
    rarity: Rarity.SSR,
    imageUrl: "/cards/rengoku-ssr.jpg",
    description:
      "Hashira Api yang berkobar dengan semangat membara untuk melindungi sesama.",
    isLimited: false,
  },
  {
    id: "card-zoro-ssr",
    name: "Roronoa Zoro",
    series: "One Piece",
    rarity: Rarity.SSR,
    imageUrl: "/cards/zoro-ssr.jpg",
    description:
      "Ahli pedang Tiga Pedang kru Topi Jerami yang bertekad menjadi pendekar terkuat.",
    isLimited: false,
  },
  {
    id: "card-yor-ssr",
    name: "Yor Forger",
    series: "Spy x Family",
    rarity: Rarity.SSR,
    imageUrl: "/cards/yor-ssr.jpg",
    description:
      "Pembunuh bayaran legendaris 'Thorn Princess' sekaligus ibu penyayang keluarga Forger.",
    isLimited: false,
  },
  {
    id: "card-igris-ssr",
    name: "Igris",
    series: "Solo Leveling",
    rarity: Rarity.SSR,
    imageUrl: "/cards/igris-ssr.jpg",
    description:
      "Ksatria bayangan berzirah merah yang setia menjaga takhta Shadow Monarch.",
    isLimited: false,
  },

  // SR (12 cards)
  {
    id: "card-stark-sr",
    name: "Stark",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.SR,
    imageUrl: "/cards/stark-sr.jpg",
    description:
      "Vanguard berhati lembut murid Eisen yang mampu menebas naga dengan kapaknya.",
    isLimited: false,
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
  },
  {
    id: "card-nobara-sr",
    name: "Nobara Kugisaki",
    series: "Jujutsu Kaisen",
    rarity: Rarity.SR,
    imageUrl: "/cards/nobara-sr.jpg",
    description:
      "Penyihir jujutsu tangguh pengguna teknik Straw Doll dan palu paku kutukan.",
    isLimited: false,
  },
  {
    id: "card-aki-sr",
    name: "Aki Hayakawa",
    series: "Chainsaw Man",
    rarity: Rarity.SR,
    imageUrl: "/cards/aki-sr.jpg",
    description:
      "Pemburu iblis Public Safety yang disiplin dengan kontrak Fox dan Curse Devil.",
    isLimited: false,
  },
  {
    id: "card-eren-sr",
    name: "Eren Yeager",
    series: "Attack on Titan",
    rarity: Rarity.SR,
    imageUrl: "/cards/eren-sr.jpg",
    description:
      "Pewaris Attack Titan yang berjuang menembus batas tembok demi kebebasan.",
    isLimited: false,
  },
  {
    id: "card-nezuko-sr",
    name: "Nezuko Kamado",
    series: "Demon Slayer",
    rarity: Rarity.SR,
    imageUrl: "/cards/nezuko-sr.jpg",
    description:
      "Adik Tanjiro yang melindungi manusia dengan Blood Demon Art api merah mudanya.",
    isLimited: false,
  },
  {
    id: "card-zenitsu-sr",
    name: "Zenitsu Agatsuma",
    series: "Demon Slayer",
    rarity: Rarity.SR,
    imageUrl: "/cards/zenitsu-sr.jpg",
    description:
      "Pengguna Pernapasan Petir Bentuk Pertama secepat kilat saat tertidur.",
    isLimited: false,
  },
  {
    id: "card-nami-sr",
    name: "Nami",
    series: "One Piece",
    rarity: Rarity.SR,
    imageUrl: "/cards/nami-sr.jpg",
    description:
      "Navigator jenius Bajak Laut Topi Jerami penguasa cuaca dengan Clima-Tact.",
    isLimited: false,
  },
  {
    id: "card-loid-sr",
    name: "Loid Forger",
    series: "Spy x Family",
    rarity: Rarity.SR,
    imageUrl: "/cards/loid-sr.jpg",
    description:
      "Agen rahasia 'Twilight' dari WISE yang menjalankan Operasi Strix dengan presisi.",
    isLimited: false,
  },
  {
    id: "card-serie-sr",
    name: "Serie",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.SR,
    imageUrl: "/cards/serie-sr.jpg",
    description:
      "Grimoire hidup dan pendiri Asosiasi Sihir Kontinental dari Era Mitos.",
    isLimited: false,
  },

  // R (12 cards)
  {
    id: "card-yuji-r",
    name: "Yuji Itadori",
    series: "Jujutsu Kaisen",
    rarity: Rarity.R,
    imageUrl: "/cards/yuji-r.jpg",
    description:
      "Petarung jarak dekat dengan kekuatan fisik luar biasa dan Black Flash.",
    isLimited: false,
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
  },
  {
    id: "card-eisen-r",
    name: "Eisen",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.R,
    imageUrl: "/cards/eisen-r.jpg",
    description:
      "Prajurit kurcaci tangguh dari Party Pahlawan dengan pertahanan tak tergoyahkan.",
    isLimited: false,
  },
  {
    id: "card-heiter-r",
    name: "Heiter",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.R,
    imageUrl: "/cards/heiter-r.jpg",
    description:
      "Pendeta cerdas Party Pahlawan sekaligus pengasuh Fern yang penuh kasih.",
    isLimited: false,
  },
  {
    id: "card-armin-r",
    name: "Armin Arlert",
    series: "Attack on Titan",
    rarity: Rarity.R,
    imageUrl: "/cards/armin-r.jpg",
    description:
      "Ahli strategi Pasukan Pengintai yang memecahkan kebuntuan lewat kecerdasan.",
    isLimited: false,
  },
  {
    id: "card-inosuke-r",
    name: "Inosuke Hashibira",
    series: "Demon Slayer",
    rarity: Rarity.R,
    imageUrl: "/cards/inosuke-r.jpg",
    description:
      "Pendekar bertopeng babi hutan pengguna Pernapasan Binatang dengan dua nichirin.",
    isLimited: false,
  },
  {
    id: "card-sanji-r",
    name: "Sanji",
    series: "One Piece",
    rarity: Rarity.R,
    imageUrl: "/cards/sanji-r.jpg",
    description:
      "Koki andal kru Topi Jerami petarung Black Leg dengan tendangan berapi.",
    isLimited: false,
  },
  {
    id: "card-chopper-r",
    name: "Tony Tony Chopper",
    series: "One Piece",
    rarity: Rarity.R,
    imageUrl: "/cards/chopper-r.jpg",
    description:
      "Dokter kapal Topi Jerami berhati hangat pengguna buah Hito Hito no Mi.",
    isLimited: false,
  },
  {
    id: "card-anya-r",
    name: "Anya Forger",
    series: "Spy x Family",
    rarity: Rarity.R,
    imageUrl: "/cards/anya-r.jpg",
    description:
      "Siswi Akademi Eden pembaca pikiran yang gemar kacang dan anime mata-mata.",
    isLimited: false,
  },
  {
    id: "card-kobeni-r",
    name: "Kobeni Higashiyama",
    series: "Chainsaw Man",
    rarity: Rarity.R,
    imageUrl: "/cards/kobeni-r.jpg",
    description:
      "Anggota Public Safety yang gugup namun memiliki kelincahan luar biasa saat terdesak.",
    isLimited: false,
  },
  {
    id: "card-gunhee-r",
    name: "Go Gunhee",
    series: "Solo Leveling",
    rarity: Rarity.R,
    imageUrl: "/cards/gunhee-r.jpg",
    description:
      "Ketua Asosiasi Hunter Korea Selatan yang berwibawa dan menjunjung keadilan.",
    isLimited: false,
  },
];

async function main() {
  for (const bannerData of SEED_BANNERS) {
    await prisma.banner.upsert({
      where: { id: bannerData.id },
      update: {
        title: bannerData.title,
        imageUrl: bannerData.imageUrl,
        isActive: bannerData.isActive,
        startDate: bannerData.startDate,
      },
      create: {
        id: bannerData.id,
        title: bannerData.title,
        imageUrl: bannerData.imageUrl,
        isActive: bannerData.isActive,
        startDate: bannerData.startDate,
      },
    });
  }

  for (const cardData of SEED_CARDS) {
    await prisma.card.upsert({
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
  }

  let bannerCardCount = 0;
  for (const bannerData of SEED_BANNERS) {
    const rateUpSet = new Set(bannerData.rateUpCardIds);
    for (const cardData of SEED_CARDS) {
      const isRateUp = rateUpSet.has(cardData.id);
      await prisma.bannerCard.upsert({
        where: {
          bannerId_cardId: {
            bannerId: bannerData.id,
            cardId: cardData.id,
          },
        },
        update: {
          isRateUp,
        },
        create: {
          bannerId: bannerData.id,
          cardId: cardData.id,
          isRateUp,
        },
      });
      bannerCardCount += 1;
    }
  }

  console.log(
    `Seed v2 selesai: ${SEED_BANNERS.length} banner aktif, ${SEED_CARDS.length} kartu, dan ${bannerCardCount} relasi BannerCard.`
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
