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
  {
    id: "banner-shonen-legends",
    title: "Shonen Legends — Naruto & Goku Rate Up",
    imageUrl: "/cards/banner-shonen-legends.jpg",
    isActive: true,
    startDate: new Date("2026-04-01T00:00:00.000Z"),
    rateUpCardIds: ["card-naruto-ur", "card-goku-ur"],
  },
  {
    id: "banner-unbound-heroes",
    title: "Unbound Heroes — Ichigo, Saitama, Gon & Asta Rate Up",
    imageUrl: "/cards/banner-unbound-heroes.jpg",
    isActive: true,
    startDate: new Date("2026-05-01T00:00:00.000Z"),
    rateUpCardIds: [
      "card-ichigo-ur",
      "card-saitama-ur",
      "card-gon-ur",
      "card-asta-ur",
    ],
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

  // === v3 Expansion (44 cards) ===

  // UR Baru (6 cards)
  {
    id: "card-naruto-ur",
    name: "Naruto Uzumaki",
    series: "Naruto",
    rarity: Rarity.UR,
    imageUrl: "/cards/naruto-ur.jpg",
    description:
      "Ninja Konoha pembawa tekad api yang bermimpi menjadi Hokage.",
    isLimited: true,
  },
  {
    id: "card-ichigo-ur",
    name: "Ichigo Kurosaki",
    series: "Bleach",
    rarity: Rarity.UR,
    imageUrl: "/cards/ichigo-ur.jpg",
    description:
      "Shinigami pengganti dengan Zanpakuto Zangetsu yang membelah takdir.",
    isLimited: true,
  },
  {
    id: "card-saitama-ur",
    name: "Saitama",
    series: "One Punch Man",
    rarity: Rarity.UR,
    imageUrl: "/cards/saitama-ur.jpg",
    description:
      "Pahlawan botak yang mengalahkan musuh apa pun dengan satu pukulan.",
    isLimited: true,
  },
  {
    id: "card-gon-ur",
    name: "Gon Freecss",
    series: "Hunter x Hunter",
    rarity: Rarity.UR,
    imageUrl: "/cards/gon-ur.jpg",
    description:
      "Pemburu muda dengan hati murni dan kekuatan Nen yang meledak.",
    isLimited: true,
  },
  {
    id: "card-asta-ur",
    name: "Asta",
    series: "Black Clover",
    rarity: Rarity.UR,
    imageUrl: "/cards/asta-ur.jpg",
    description:
      "Penyihir tanpa mana yang menebas takdir dengan pedang anti-sihir.",
    isLimited: true,
  },
  {
    id: "card-goku-ur",
    name: "Son Goku",
    series: "Dragon Ball",
    rarity: Rarity.UR,
    imageUrl: "/cards/goku-ur.jpg",
    description:
      "Saiyan legendaris yang terus melampaui batas demi pertarungan terkuat.",
    isLimited: true,
  },

  // SSR Baru (10 cards)
  {
    id: "card-sasuke-ssr",
    name: "Sasuke Uchiha",
    series: "Naruto",
    rarity: Rarity.SSR,
    imageUrl: "/cards/sasuke-ssr.jpg",
    description:
      "Uchiha terakhir pewaris Sharingan yang menempuh jalan penebusan.",
    isLimited: false,
  },
  {
    id: "card-rukia-ssr",
    name: "Rukia Kuchiki",
    series: "Bleach",
    rarity: Rarity.SSR,
    imageUrl: "/cards/rukia-ssr.jpg",
    description:
      "Shinigami dari Soul Society yang memberikan kekuatan pada Ichigo.",
    isLimited: false,
  },
  {
    id: "card-genos-ssr",
    name: "Genos",
    series: "One Punch Man",
    rarity: Rarity.SSR,
    imageUrl: "/cards/genos-ssr.jpg",
    description:
      "Cyborg murid Saitama yang memburu kekuatan demi balas dendam.",
    isLimited: false,
  },
  {
    id: "card-light-ssr",
    name: "Light Yagami",
    series: "Death Note",
    rarity: Rarity.SSR,
    imageUrl: "/cards/light-ssr.jpg",
    description:
      "Siswa jenius pemilik Death Note yang ingin menciptakan dunia baru.",
    isLimited: false,
  },
  {
    id: "card-killua-ssr",
    name: "Killua Zoldyck",
    series: "Hunter x Hunter",
    rarity: Rarity.SSR,
    imageUrl: "/cards/killua-ssr.jpg",
    description:
      "Assassin keluarga Zoldyck yang menjadi sahabat setia Gon.",
    isLimited: false,
  },
  {
    id: "card-yuno-ssr",
    name: "Yuno",
    series: "Black Clover",
    rarity: Rarity.SSR,
    imageUrl: "/cards/yuno-ssr.jpg",
    description:
      "Jenius sihir angin dan rival Asta yang tenang dan karismatik.",
    isLimited: false,
  },
  {
    id: "card-rem-ssr",
    name: "Rem",
    series: "Re:Zero",
    rarity: Rarity.SSR,
    imageUrl: "/cards/rem-ssr.jpg",
    description:
      "Maid oni kembar yang setia melindungi Subaru dengan morningstar.",
    isLimited: false,
  },
  {
    id: "card-vegeta-ssr",
    name: "Vegeta",
    series: "Dragon Ball",
    rarity: Rarity.SSR,
    imageUrl: "/cards/vegeta-ssr.jpg",
    description:
      "Pangeran Saiyan yang sombong namun tak pernah menyerah mengejar Goku.",
    isLimited: false,
  },
  {
    id: "card-natsu-ssr",
    name: "Natsu Dragneel",
    series: "Fairy Tail",
    rarity: Rarity.SSR,
    imageUrl: "/cards/natsu-ssr.jpg",
    description:
      "Dragon Slayer Api dari Fairy Tail yang bertarung dengan semangat membara.",
    isLimited: false,
  },
  {
    id: "card-mikey-ssr",
    name: 'Manjiro "Mikey" Sano',
    series: "Tokyo Revengers",
    rarity: Rarity.SSR,
    imageUrl: "/cards/mikey-ssr.jpg",
    description:
      "Pemimpin Tokyo Manji Gang yang karismatik dan tak terkalahkan.",
    isLimited: false,
  },

  // SR Baru (15 cards)
  {
    id: "card-kakashi-sr",
    name: "Kakashi Hatake",
    series: "Naruto",
    rarity: Rarity.SR,
    imageUrl: "/cards/kakashi-sr.jpg",
    description: "Jōnin Copy Ninja Konoha dengan Sharingan dan seribu jutsu.",
    isLimited: false,
  },
  {
    id: "card-sakura-sr",
    name: "Sakura Haruno",
    series: "Naruto",
    rarity: Rarity.SR,
    imageUrl: "/cards/sakura-sr.jpg",
    description:
      "Ninja medis Konoha dengan kekuatan dahsyat warisan Tsunade.",
    isLimited: false,
  },
  {
    id: "card-byakuya-sr",
    name: "Byakuya Kuchiki",
    series: "Bleach",
    rarity: Rarity.SR,
    imageUrl: "/cards/byakuya-sr.jpg",
    description:
      "Kapten Divisi 6 Gotei 13 dengan Senbonzakura yang anggun mematikan.",
    isLimited: false,
  },
  {
    id: "card-tatsumaki-sr",
    name: "Tatsumaki",
    series: "One Punch Man",
    rarity: Rarity.SR,
    imageUrl: "/cards/tatsumaki-sr.jpg",
    description:
      "Esper peringkat S kelas 2, Tornado of Terror yang tak tertandingi.",
    isLimited: false,
  },
  {
    id: "card-l-sr",
    name: "L",
    series: "Death Note",
    rarity: Rarity.SR,
    imageUrl: "/cards/l-sr.jpg",
    description:
      "Detektif misterius terbesar dunia yang memburu Kira tanpa henti.",
    isLimited: false,
  },
  {
    id: "card-kurapika-sr",
    name: "Kurapika",
    series: "Hunter x Hunter",
    rarity: Rarity.SR,
    imageUrl: "/cards/kurapika-sr.jpg",
    description:
      "Pemburu terakhir klan Kurta dengan mata merah Scarlet Eyes.",
    isLimited: false,
  },
  {
    id: "card-noelle-sr",
    name: "Noelle Silva",
    series: "Black Clover",
    rarity: Rarity.SR,
    imageUrl: "/cards/noelle-sr.jpg",
    description:
      "Bangsawan Silva dengan sihir air yang tak terkendali namun dahsyat.",
    isLimited: false,
  },
  {
    id: "card-emilia-sr",
    name: "Emilia",
    series: "Re:Zero",
    rarity: Rarity.SR,
    imageUrl: "/cards/emilia-sr.jpg",
    description: "Setengah elf kandidat raja dengan roh Puck dan sihir es.",
    isLimited: false,
  },
  {
    id: "card-piccolo-sr",
    name: "Piccolo",
    series: "Dragon Ball",
    rarity: Rarity.SR,
    imageUrl: "/cards/piccolo-sr.jpg",
    description:
      "Namekian bijak guru Gohan yang melindungi Bumi dengan Makankosappo.",
    isLimited: false,
  },
  {
    id: "card-erza-sr",
    name: "Erza Scarlet",
    series: "Fairy Tail",
    rarity: Rarity.SR,
    imageUrl: "/cards/erza-sr.jpg",
    description:
      "Titania penyihir armor yang tak terkalahkan dan setia pada guild.",
    isLimited: false,
  },
  {
    id: "card-lucy-sr",
    name: "Lucy Heartfilia",
    series: "Fairy Tail",
    rarity: Rarity.SR,
    imageUrl: "/cards/lucy-sr.jpg",
    description:
      "Celestial Spirit Mage Fairy Tail dengan kunci roh bintang.",
    isLimited: false,
  },
  {
    id: "card-draken-sr",
    name: 'Ken "Draken" Ryuguji',
    series: "Tokyo Revengers",
    rarity: Rarity.SR,
    imageUrl: "/cards/draken-sr.jpg",
    description:
      "Wakil pemimpin Toman yang setia dan menjadi penyeimbang Mikey.",
    isLimited: false,
  },
  {
    id: "card-giyu-sr",
    name: "Giyu Tomioka",
    series: "Demon Slayer",
    rarity: Rarity.SR,
    imageUrl: "/cards/giyu-sr.jpg",
    description:
      "Hashira Air yang tenang dan menjadi mentor diam-diam Tanjiro.",
    isLimited: false,
  },
  {
    id: "card-robin-sr",
    name: "Nico Robin",
    series: "One Piece",
    rarity: Rarity.SR,
    imageUrl: "/cards/robin-sr.jpg",
    description:
      "Arkeolog Topi Jerami pembaca Poneglyph dengan Hana Hana no Mi.",
    isLimited: false,
  },
  {
    id: "card-maki-sr",
    name: "Maki Zenin",
    series: "Jujutsu Kaisen",
    rarity: Rarity.SR,
    imageUrl: "/cards/maki-sr.jpg",
    description:
      "Penyihir Zenin yang menolak takdir klan dengan senjata terkutuk.",
    isLimited: false,
  },

  // R Baru (13 cards)
  {
    id: "card-hinata-r",
    name: "Hinata Hyuga",
    series: "Naruto",
    rarity: Rarity.R,
    imageUrl: "/cards/hinata-r.jpg",
    description:
      "Pewaris klan Hyuga dengan Byakugan dan tekad yang lembut namun kuat.",
    isLimited: false,
  },
  {
    id: "card-renji-r",
    name: "Renji Abarai",
    series: "Bleach",
    rarity: Rarity.R,
    imageUrl: "/cards/renji-r.jpg",
    description: "Wakil kapten Divisi 6 dengan Zabimaru yang liar dan setia.",
    isLimited: false,
  },
  {
    id: "card-kon-r",
    name: "Kon",
    series: "Bleach",
    rarity: Rarity.R,
    imageUrl: "/cards/kon-r.jpg",
    description: "Boneka singa usil yang selalu mencari tubuh dan perhatian.",
    isLimited: false,
  },
  {
    id: "card-leorio-r",
    name: "Leorio Paradinight",
    series: "Hunter x Hunter",
    rarity: Rarity.R,
    imageUrl: "/cards/leorio-r.jpg",
    description:
      "Calon dokter yang bercita-cita menyembuhkan semua orang secara gratis.",
    isLimited: false,
  },
  {
    id: "card-luck-r",
    name: "Luck Voltia",
    series: "Black Clover",
    rarity: Rarity.R,
    imageUrl: "/cards/luck-r.jpg",
    description: "Penyihir petir Black Bulls yang haus pertarungan seru.",
    isLimited: false,
  },
  {
    id: "card-subaru-r",
    name: "Subaru Natsuki",
    series: "Re:Zero",
    rarity: Rarity.R,
    imageUrl: "/cards/subaru-r.jpg",
    description:
      "Pemuda yang kembali dari kematian demi melindungi orang yang dicintainya.",
    isLimited: false,
  },
  {
    id: "card-ram-r",
    name: "Ram",
    series: "Re:Zero",
    rarity: Rarity.R,
    imageUrl: "/cards/ram-r.jpg",
    description:
      "Maid oni kembar kakak Rem dengan sihir angin yang tajam.",
    isLimited: false,
  },
  {
    id: "card-krillin-r",
    name: "Krillin",
    series: "Dragon Ball",
    rarity: Rarity.R,
    imageUrl: "/cards/krillin-r.jpg",
    description:
      "Sahabat manusia terkuat Goku dengan Destructo Disc yang mematikan.",
    isLimited: false,
  },
  {
    id: "card-bulma-r",
    name: "Bulma",
    series: "Dragon Ball",
    rarity: Rarity.R,
    imageUrl: "/cards/bulma-r.jpg",
    description:
      "Ilmuwan jenius kapsul dan sahabat pertama Goku dalam petualangan.",
    isLimited: false,
  },
  {
    id: "card-gray-r",
    name: "Gray Fullbuster",
    series: "Fairy Tail",
    rarity: Rarity.R,
    imageUrl: "/cards/gray-r.jpg",
    description:
      "Penyihir es Fairy Tail rival Natsu dengan gaya bertarung dingin.",
    isLimited: false,
  },
  {
    id: "card-takemichi-r",
    name: "Takemichi Hanagaki",
    series: "Tokyo Revengers",
    rarity: Rarity.R,
    imageUrl: "/cards/takemichi-r.jpg",
    description:
      "Pemuda yang melompati waktu demi menyelamatkan teman-temannya.",
    isLimited: false,
  },
  {
    id: "card-chifuyu-r",
    name: "Chifuyu Matsuno",
    series: "Tokyo Revengers",
    rarity: Rarity.R,
    imageUrl: "/cards/chifuyu-r.jpg",
    description: "Wakil kapten Divisi 1 Toman yang setia pada Takemichi.",
    isLimited: false,
  },
  {
    id: "card-ubel-r",
    name: "Übel",
    series: "Frieren: Beyond Journey's End",
    rarity: Rarity.R,
    imageUrl: "/cards/ubel-r.jpg",
    description: "Penyihir Kelas Satu yang berbahaya dengan sihir Reelseiden.",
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
    `Seed v3 selesai: ${SEED_BANNERS.length} banner aktif, ${SEED_CARDS.length} kartu, dan ${bannerCardCount} relasi BannerCard.`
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
