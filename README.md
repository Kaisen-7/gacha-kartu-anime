# AnimeCard Gacha — Website Gacha Kartu Anime

Aplikasi web gacha kartu anime berbasis **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, **Prisma ORM (PostgreSQL / Neon)**, **Better Auth (Google & Discord)**, dan **Motion (`motion/react`)**.

Seluruh perhitungan RNG (`node:crypto` `randomInt`), sistem *pity* (Soft Pity pull ke-74, Hard Pity pull ke-90), mekanik 50/50 *Rate Up*, garansi minimal 1 SR pada 10-pull, pemotongan koin, dan pembaruan inventaris dijalankan di sisi server (`src/actions/gacha.ts`) dalam satu `prisma.$transaction`.

## Fitur Utama

- **Server-Side Gacha Engine (`src/lib/gacha-rates.ts`, `src/actions/gacha.ts`):**
  - Drop rate: UR `0.6%` (Soft Pity pull ke-74, Hard Pity pull ke-90), SSR `2.4%`, SR `12.0%` (garansi minimal 1 SR per 10-pull), R `85.0%`.
  - Sistem 50/50 untuk kartu UR *Rate Up* lewat `PityTracker.isGuaranteed`.
  - Transaksi atomik (`prisma.$transaction`) untuk saldo koin, `UserCard` (duplikat menambah `quantity`), `PityTracker`, dan `PullHistory`.
- **Klaim Koin Harian (`src/actions/reward.ts`):**
  - Klaim `+160` koin setiap 24 jam sekali via `claimDaily()`.
- **Animasi Summon & Kartu Holografik (`src/components/gacha/`):**
  - Aura summon sesuai *rarity* tertinggi (`R` biru, `SR` ungu, `SSR` emas, `UR` pelangi/merah), tombol **Skip**, dan *card flip* 3D.
  - Efek *tilt* 3D mengikuti kursor dan kilau holografik pada kartu **SSR** dan **UR** (`HoloCard.tsx`).
- **Halaman Lengkap:**
  - `/` — Landing page dan pratinjau banner aktif.
  - `/gacha` — Banner aktif, 1x/10x Pull, indikator Pity, klaim harian, dan modal Detail Drop Rate.
  - `/inventory` — Koleksi kartu pengguna dengan filter *Rarity* & *Series* serta badge duplikat (`xN`).
  - `/login` — Autentikasi Better Auth (Google & Discord).

## Cara Menjalankan di Lokal

1. **Instal dependensi:**
   ```bash
   npm install
   ```

2. **Siapkan variabel lingkungan (`.env.local`):**
   Salin `.env.example` ke `.env.local` lalu isi nilainya:
   ```bash
   cp .env.example .env.local
   ```
   Variabel yang digunakan:
   - `DATABASE_URL` (PostgreSQL pooled URL, mis. Neon)
   - `DIRECT_URL` (PostgreSQL direct / non-pooler URL untuk migrasi Prisma)
   - `BETTER_AUTH_SECRET` (string acak rahasia untuk Better Auth)
   - `BETTER_AUTH_URL` (`http://localhost:3000` di lokal)
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`
   - `DISCORD_CLIENT_ID` & `DISCORD_CLIENT_SECRET`

3. **Sinkronkan skema Prisma & isi data awal:**
   > Catatan: Prisma CLI membaca `.env`, atau muat `.env.local` ke shell sebelum menjalankan perintah.
   ```bash
   set -a && source .env.local && set +a
   npx prisma generate
   npx prisma db push
   npx prisma db seed
   ```

4. **Jalankan server pengembangan:**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.

## Cara Menambah Kartu Baru

1. Unduh gambar kartu potret (disarankan rasio 2:3, format JPG/WebP, < 500 KB) ke `public/cards/`, lalu catat URL sumber dan pemegang hak ciptanya di `assets-downloads/ASSETS.md`.
2. Tambahkan entri kartu ke array `SEED_CARDS` di `prisma/seed.ts` dengan `id` unik, `rarity`, `series`, `imageUrl` (`/cards/nama-file.jpg`), dan `isRateUp`.
3. Jalankan ulang seed (bersifat *idempotent*):
   ```bash
   set -a && source .env.local && set +a
   npx prisma db seed
   ```

## Deploy ke Vercel

1. Push repositori ke GitHub (pastikan `.env.local` tetap diabaikan oleh `.gitignore`).
2. Hubungkan repositori ke proyek baru di **Vercel**.
3. Masukkan seluruh *Environment Variables* dari `.env.example` di **Vercel Project Settings → Environment Variables** (ubah `BETTER_AUTH_URL` ke domain produksi Vercel, serta tambahkan callback URL OAuth `/api/auth/callback/google` dan `/api/auth/callback/discord` di konsol Google/Discord).
4. Jalankan `npx prisma db push` dan `npx prisma db seed` terhadap database produksi Neon sebelum atau saat rilis pertama.

## Kredensial / Akses yang Masih Dibutuhkan

- **Neon PostgreSQL (`DATABASE_URL`, `DIRECT_URL`):** Dibutuhkan untuk menjalankan `npx prisma db push`, `npx prisma db seed`, login, transaksi gacha, dan inventaris.
- **Google & Discord OAuth (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `BETTER_AUTH_SECRET`):** Dibutuhkan agar tombol login OAuth bekerja secara *live*.
- **Cloudflare R2 (Opsional — Phase 5):** Jika aset kartu dipindahkan dari `public/cards/` ke R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`), daftarkan domain R2 di `images.remotePatterns` pada `next.config.ts`.
