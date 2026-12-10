# Blueprint Proyek: Website Gacha Kartu Anime / Waifu

Dokumen ini adalah panduan teknis dan arsitektur lengkap untuk membangun aplikasi web gacha kartu anime yang aman, *scalable*, dan siap di-*deploy* ke Vercel.

## 1. Tech Stack

* **Framework:** Next.js (App Router, TypeScript)

* **Styling & Animasi:** Tailwind CSS + Motion (`motion/react`) untuk animasi *flip* kartu, *cutscene* gacha, dan efek holografik 3D.

* **Database:** PostgreSQL via **Neon** atau **Prisma Postgres** (Vercel Marketplace).

* **ORM:** Prisma ORM (`@prisma/client`).

* **Autentikasi:** Better Auth (mendukung login Discord & Google, tersimpan langsung di PostgreSQL).

* **Storage Gambar:** Cloudflare R2 (untuk menyimpan aset gambar kartu HD tanpa membebani *bandwidth* Vercel).

* **Rate Limiting (Opsional/Disarankan):** Upstash Redis untuk mencegah *spam click* atau bot.

* **Deployment:** Vercel.

## 2. Struktur Folder Proyek

```
├── prisma/
│   ├── schema.prisma        # Skema tabel database
│   └── seed.ts              # Script untuk mengisi data awal kartu & banner
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── auth/[...all]/route.ts  # Endpoint Better Auth
│   │   ├── (auth)/login/page.tsx       # Halaman Login
│   │   ├── gacha/page.tsx              # Halaman utama Banner & Pull
│   │   ├── inventory/page.tsx          # Koleksi kartu milik user
│   │   ├── layout.tsx
│   │   └── page.tsx                    # Landing page / Dashboard
│   ├── actions/
│   │   ├── gacha.ts         # Server Action: logika RNG, pity, & transaksi DB
│   │   └── reward.ts        # Server Action: klaim koin harian (daily login)
│   ├── components/
│   │   ├── gacha/
│   │   │   ├── BannerView.tsx
│   │   │   ├── SummonAnimation.tsx     # Cutscene & reveal kartu
│   │   │   └── HoloCard.tsx            # Komponen kartu 3D/Holografik
│   │   └── ui/
│   └── lib/
│       ├── prisma.ts        # Singleton Prisma Client
│       ├── auth.ts          # Konfigurasi Better Auth
│       └── gacha-rates.ts   # Konstanta drop rate & aturan pity
├── .env.local
└── next.config.ts

```

## 3. Skema Database (`prisma/schema.prisma`)

Skema ini dirancang untuk menjamin konsistensi saldo koin, inventaris kartu, dan hitungan *pity* per *banner*.

```
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")       // Pooled connection URL
  directUrl = env("DIRECT_URL")         // Direct connection URL (untuk migrasi)
}

enum Rarity {
  R
  SR
  SSR
  UR
}

model User {
  id            String        @id @default(cuid())
  name          String?
  email         String        @unique
  image         String?
  coins         Int           @default(1600) // Modal awal 10-pull
  lastDailyAt   DateTime?
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt

  inventory     UserCard[]
  pityTrackers  PityTracker[]
  pullHistories PullHistory[]
}

model Card {
  id          String       @id @default(cuid())
  name        String
  series      String       // Asal anime/game
  rarity      Rarity
  imageUrl    String       // URL gambar dari Cloudflare R2
  description String?
  isLimited   Boolean      @default(false)

  banners     BannerCard[]
  owners      UserCard[]
  histories   PullHistory[]
}

model Banner {
  id          String        @id @default(cuid())
  title       String
  imageUrl    String
  costPerPull Int           @default(160)
  isActive    Boolean       @default(true)
  startDate   DateTime      @default(now())
  endDate     DateTime?

  cards       BannerCard[]
  pities      PityTracker[]
  histories   PullHistory[]
}

model BannerCard {
  id       String  @id @default(cuid())
  bannerId String
  cardId   String
  isRateUp Boolean @default(false) // Menandai kartu featured (50/50)

  banner   Banner  @relation(fields: [bannerId], references: [id], onDelete: Cascade)
  card     Card    @relation(fields: [cardId], references: [id], onDelete: Cascade)

  @@unique([bannerId, cardId])
}

model UserCard {
  id         String   @id @default(cuid())
  userId     String
  cardId     String
  quantity   Int      @default(1) // Untuk sistem duplikat / limit break
  obtainedAt DateTime @default(now())

  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  card       Card     @relation(fields: [cardId], references: [id], onDelete: Cascade)

  @@unique([userId, cardId])
}

model PityTracker {
  id             String  @id @default(cuid())
  userId         String
  bannerId       String
  pityCount      Int     @default(0)     // Jumlah pull sejak SSR/UR terakhir
  isGuaranteed   Boolean @default(false) // True jika sebelumnya kalah 50/50

  user           User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  banner         Banner  @relation(fields: [bannerId], references: [id], onDelete: Cascade)

  @@unique([userId, bannerId])
}

model PullHistory {
  id        String   @id @default(cuid())
  userId    String
  bannerId  String
  cardId    String
  rarity    Rarity
  createdAt DateTime @default(now())

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  banner    Banner   @relation(fields: [bannerId], references: [id], onDelete: Cascade)
  card      Card     @relation(fields: [cardId], references: [id], onDelete: Cascade)
}

```

## 4. Mekanik & Logika Gacha (Server-Side)

Semua perhitungan **wajib** dijalankan di *Server Action* (`src/actions/gacha.ts`) agar tidak bisa dimanipulasi dari sisi klien.

### A. Drop Rate & Sistem Pity

* **UR (Ultra Rare / Featured):** `0.6%` (Soft Pity mulai di pull ke-74, Hard Pity di pull ke-90).

* **SSR (Super Super Rare):** `2.4%`

* **SR (Super Rare):** `12.0%` (Garansi minimal 1 SR setiap 10-pull).

* **R (Rare):** `85.0%`

### B. Alur Transaksi Atomik (`prisma.$transaction`)

Saat user menekan tombol **1x Pull** atau **10x Pull**:

1. **Validasi Sesi:** Pastikan user sudah login.

2. **Cek Saldo:** Hitung total biaya (`costPerPull * count`). Jika `user.coins < totalCost`, lempar error.

3. **Ambil Data Pity & Pool Kartu:** Ambil `PityTracker` user untuk banner tersebut dan daftar kartu di `BannerCard`.

4. **Looping RNG (1x atau 10x):**

   * Tambahkan `pityCount + 1`.

   * Tentukan *rarity* berdasarkan angka acak (`crypto.randomInt` atau `Math.random()`) dan status *pity*.

   * Jika mendapat **UR**, reset `pityCount = 0`. Cek sistem 50/50 (`isGuaranteed`) untuk menentukan apakah dapat kartu *Rate Up* atau standar.

5. **Eksekusi Database dalam 1 Transaksi:**

   * Kurangi `user.coins`.

   * `upsert` kartu yang didapat ke tabel `UserCard` (tambah `quantity` jika sudah punya).

   * Update `PityTracker`.

   * Simpan log ke `PullHistory`.

6. **Return Hasil:** Kembalikan array kartu yang didapat beserta sisa koin ke klien untuk memutar animasi gacha.

## 5. Spesifikasi UI/UX & Animasi

* **Halaman Gacha (`/gacha`):**

  * Tampilkan gambar *banner* aktif, sisa koin di pojok kanan atas, dan tombol **1x Pull** serta **10x Pull**.

  * Tampilkan indikator *pity* (misal: `Pity: 42 / 90`) dan modal *Detail Drop Rate*.

* **Animasi Summon (`SummonAnimation.tsx`):**

  * Cahaya/aura awal berubah warna sesuai *rarity* tertinggi yang didapat (Biru = R, Ungu = SR, Emas = SSR, Pelangi/Merah = UR).

  * Tombol **Skip** di pojok kanan atas.

  * Efek *card flip* 3D saat kartu dibuka satu per satu atau sekaligus.

* **Efek Kartu Holografik (`HoloCard.tsx`):**

  * Khusus kartu **SSR** dan **UR**, tambahkan efek *tilt* (miring mengikuti kursor) dan kilau gradien holografik menggunakan CSS + Motion.

* **Halaman Inventaris (`/inventory`):**

  * Grid koleksi kartu milik user dengan filter berdasarkan *Rarity* dan *Series*, serta badge jumlah duplikat (misal `x3`).

## 6. Checklist Eksekusi (Step-by-Step untuk Antigravity)

Gunakan tahapan ini secara berurutan saat mengeksekusi proyek:

* \[ \] **Phase 1: Inisialisasi Proyek & Database**

  * Inisialisasi Next.js (App Router, TypeScript, Tailwind CSS).

  * Instal dependensi: `prisma`, `@prisma/client`, `motion`, `lucide-react`, `better-auth`.

  * Buat database Neon / Prisma Postgres di Vercel dan masukkan `DATABASE_URL` & `DIRECT_URL` ke `.env.local`.

  * Salin skema Prisma di atas dan jalankan `npx prisma db push`.

* \[ \] **Phase 2: Seeding & Autentikasi**

  * Buat `prisma/seed.ts` berisi minimal 10-15 kartu sampel (R, SR, SSR, UR) dan 1 Banner aktif, lalu jalankan `npx prisma db seed`.

  * Setup Better Auth dengan provider Discord/Google dan buat halaman `/login`.

* \[ \] **Phase 3: Backend Gacha Engine**

  * Buat `src/lib/gacha-rates.ts` dan `src/actions/gacha.ts` dengan `prisma.$transaction`.

  * Buat `src/actions/reward.ts` untuk fitur klaim koin harian.

* \[ \] **Phase 4: Frontend & Animasi**

  * Bangun halaman `/gacha` lengkap dengan `SummonAnimation.tsx` dan `HoloCard.tsx`.

  * Bangun halaman `/inventory` untuk menampilkan koleksi kartu user.

* \[ \] **Phase 5: Optimasi & Deploy**

  * Pindahkan aset gambar kartu ke Cloudflare R2 dan daftarkan domain R2 di `next.config.ts` (`images.remotePatterns`).

  * Push ke GitHub dan *deploy* ke Vercel.