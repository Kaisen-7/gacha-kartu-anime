# AnimeCard Gacha — Website Gacha Kartu Anime (v3)

Aplikasi web gacha kartu anime berbasis **Next.js 16.5 (App Router, TypeScript, Cache Components)**, **Tailwind CSS v4**, **Prisma ORM (PostgreSQL / Neon)**, **Better Auth (Google OAuth)**, dan **Motion (`motion/react`)**.

Seluruh perhitungan RNG (`node:crypto` `randomInt`), kuota harian WIB (`Asia/Jakarta`), konversi duplikat ke *Bonus Pull*, bonus *Streak Harian*, sistem *pity* (Soft Pity pull ke-120, Hard Pity pull ke-150), mekanik 50/50 *Rate Up*, garansi minimal 1 SR pada 10-pull, dan pembaruan inventaris + riwayat pull dijalankan di sisi server (`src/actions/gacha.ts`) dalam satu `prisma.$transaction` dengan row lock `SELECT ... FOR UPDATE`.

## Fitur Utama v3

- **Limit Harian 100 Pull/Hari & Bonus Pull Persisten (`src/lib/daily-limit.ts`):**
  - Setiap pengguna mendapat kuota **100 pull per hari** dengan lazy reset otomatis setiap pukul **00:00 WIB (`Asia/Jakarta`, UTC+7)**. Sisa kuota harian hangus saat berganti hari.
  - `bonusPulls` dan `dupePoints` hasil konversi duplikat maupun bonus streak bersifat **persisten lintas hari**.
  - Urutan konsumsi saat pull: memakai sisa kuota harian terlebih dahulu, lalu mengambil sisanya dari `bonusPulls`.
- **Konversi Kartu Duplikat (`100 poin = +1 Bonus Pull`):**
  - **R duplikat:** `+20 poin` (`0,2` pull)
  - **SR duplikat:** `+100 poin` (`+1 Bonus Pull`)
  - **SSR duplikat:** `+500 poin` (`+5 Bonus Pull`)
  - **UR duplikat:** `+1.500 poin` (`+15 Bonus Pull`)
  - `UserCard.quantity` tetap bertambah (`xN`) sebagai catatan histori perolehan koleksi.
- **Streak Harian WIB:**
  - Pull pertama setiap hari kalender WIB berturut-turut memberikan **`+2` Bonus Pull/hari** hingga maksimal **`+10` Bonus Pull/hari** (Hari ke-1 `+2`, Hari ke-2 `+4`, ..., Hari ke-5 dst. `+10`).
- **Server-Side Gacha Engine & Pity Lebih Menantang (`src/lib/gacha-rates.ts`, `src/actions/gacha.ts`):**
  - Base drop rate v2: **UR `0,3%`**, **SSR `1,5%`**, **SR `8,2%`**, **R `90,0%`**.
  - **Soft Pity:** mulai pull ke-**120**; **Hard Pity:** pull ke-**150** dijamin 100% UR.
  - **Sistem 50/50 Rate Up** terpisah per banner lewat `PityTracker`.
  - **Garansi 10-Pull:** minimal 1 kartu SR atau lebih tinggi per 10x pull.
- **84 Karakter HD (18 Seri) & 5 Banner Aktif (`prisma/seed.ts`):**
  - Banner 1: *Beyond Journey's End — Frieren Rate Up* (Rate Up: Frieren)
  - Banner 2: *Cursed Domain — Gojo & Sukuna Rate Up* (Rate Up: Satoru Gojo, Ryomen Sukuna)
  - Banner 3: *Grand Legends — Luffy, Levi & Tanjiro Rate Up* (Rate Up: Monkey D. Luffy, Levi Ackerman, Tanjiro Kamado)
  - Banner 4: *Shonen Legends — Naruto & Goku Rate Up* (Rate Up: Naruto Uzumaki, Son Goku)
  - Banner 5: *Unbound Heroes — Ichigo, Saitama, Gon & Asta Rate Up* (Rate Up: Ichigo Kurosaki, Saitama, Gon Freecss, Asta)
  - Seluruh 89 aset gambar HD berada di `public/cards/` dan terdokumentasi di `assets-downloads/ASSETS.md`.
- **Kartu Holografik 3D Touch-First, Foil SSR Beranimasi & Bagikan UR/SSR (`HoloCard.tsx`, `CardPreviewModal.tsx`, `src/lib/share-card.ts`):**
  - Desain frame bertingkat per rarity (`R`, `SR`, `SSR` border emas beranimasi `holo-gold-border`, `UR` border prismatik beranimasi `holo-prismatic-border`), flip 3D dua sisi, touch-drag 3D tilt (`Pointer Events` + `touch-action: none` khusus modal/reveal), tap-to-flip, tombol **Lihat di Inventaris**, dan tombol **Bagikan** (Web Share API + fallback clipboard) eksklusif untuk kartu **UR** & **SSR**.
- **Urutan Reveal Summon (`SummonAnimation.tsx`):**
  - Fase reveal menampilkan kartu terurut dari rarity terendah ke tertinggi (`R → SR → SSR → UR`) untuk ketegangan maksimal, sementara layar ringkasan tetap mempertahankan urutan pull asli.
- **Halaman Lengkap:**
  - `/` — Landing page dinamis dengan jumlah seri aktual (18 seri), ringkasan mekanik, showcase 5 banner aktif, dan footer global.
  - `/gacha` — Tab 5 banner aktif responsif, strip kartu Rate Up interaktif, panel kuota harian + bonus pull + streak harian, 1x/10x Pull, indikator Pity, dan modal Detail Drop Rate dengan grup rarity *collapsible* dan pencarian kartu.
  - `/inventory` — Toggle mode **Koleksiku** dan **Katalog (84)** (menampilkan kartu yang belum dimiliki), progres koleksi unik (`X / 84 Kartu Unik`), progres per seri, filter Rarity & Series, kontrol sortir (Rarity, Terbaru, Nama A–Z, Jumlah Terbanyak), serta modal preview 3D interaktif.
  - `/history` — Halaman riwayat pull kronologis (zona waktu WIB, paginasi 20 entri/halaman, filter Rarity & Banner, statistik 4 kolom Total Pull / UR / SSR / SR, distribusi rarity, dan jumlah kartu unik yang pernah diperoleh).
  - `/login` — Autentikasi Better Auth (Google OAuth).

## Cara Menjalankan di Lokal

1. **Instal dependensi:**
   ```bash
   npm install
   ```

2. **Siapkan variabel lingkungan (`.env.local`):**
   Salin `.env.example` ke `.env.local` lalu isi nilainya (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).

3. **Sinkronkan skema Prisma & isi data seed v2:**
   > Catatan: Untuk migrasi dari v1 yang menghapus kolom lama (`User.coins`, `User.lastDailyAt`, `Banner.costPerPull`), pastikan backup DB terlebih dahulu sebelum menambahkan `--accept-data-loss`.
   ```bash
   set -a && source .env.local && set +a
   npx prisma generate
   npx prisma db push --accept-data-loss
   npx prisma db seed
   ```

4. **Jalankan server pengembangan:**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.

## Operasional Produksi: Publikasi Google OAuth

Agar seluruh pengguna Google (di luar daftar *Test Users* pengembangan) dapat masuk secara terbuka di produksi:
1. Buka **Google Cloud Console → Google Auth Platform → Clients** dan pastikan:
   - Authorized JavaScript Origins memuat `https://gacha-kartu-anime.vercel.app`
   - Authorized Redirect URIs memuat `https://gacha-kartu-anime.vercel.app/api/auth/callback/google`
2. Pada **Google Auth Platform → Data Access**, pastikan hanya *non-sensitive scopes* (`openid`, `email`, `profile`) yang digunakan.
3. Pada **Google Auth Platform → Audience**, klik **Publish App** untuk mengubah status dari *Testing* menjadi **In Production**.
