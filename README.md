# AnimeCard Gacha — Website Gacha Kartu Anime (v4)

Aplikasi web gacha kartu anime berbasis **Next.js 16.5 (App Router, TypeScript, Cache Components)**, **Tailwind CSS v4**, **Prisma ORM (PostgreSQL / Neon)**, **Better Auth (Google OAuth)**, dan **Motion (`motion/react`)**.

Seluruh perhitungan RNG (`node:crypto` `randomInt`), kuota harian WIB (`Asia/Jakarta`), konversi duplikat ke *Bonus Pull*, bonus *Streak Harian*, sistem *pity* (Soft Pity pull ke-120, Hard Pity pull ke-150), mekanik 50/50 *Rate Up*, garansi minimal 1 SR pada 10-pull, klaim misi/achievement, dan pembaruan inventaris + riwayat pull dijalankan di sisi server (`src/actions/gacha.ts`, `src/actions/missions.ts`) dalam satu `prisma.$transaction` dengan row lock `SELECT ... FOR UPDATE`.

## Fitur Utama v4

- **Limit Harian 100 Pull/Hari, Pengingat Reset WIB & Bonus Pull Persisten (`src/lib/daily-limit.ts`, `DailyResetCountdown.tsx`):**
  - Setiap pengguna mendapat kuota **100 pull per hari** dengan lazy reset otomatis setiap pukul **00:00 WIB (`Asia/Jakarta`, UTC+7)** serta hitung mundur *real-time* menuju 00:00 WIB dan pengingat kuota tersisa saat kurang dari 3 jam sebelum reset. Sisa kuota harian hangus saat berganti hari.
  - `bonusPulls` dan `dupePoints` hasil konversi duplikat, bonus streak, maupun hadiah misi bersifat **persisten lintas hari**.
  - Urutan konsumsi saat pull: memakai sisa kuota harian terlebih dahulu, lalu mengambil sisanya dari `bonusPulls`.
- **Konversi Kartu Duplikat (`100 poin = +1 Bonus Pull`):**
  - **R duplikat:** `+20 poin` (`0,2` pull)
  - **SR duplikat:** `+100 poin` (`+1 Bonus Pull`)
  - **SSR duplikat:** `+500 poin` (`+5 Bonus Pull`)
  - **UR duplikat:** `+1.500 poin` (`+15 Bonus Pull`)
  - `UserCard.quantity` tetap bertambah (`xN`) sebagai catatan histori perolehan koleksi.
- **Streak Harian WIB:**
  - Pull pertama setiap hari kalender WIB berturut-turut memberikan **`+2` Bonus Pull/hari** hingga maksimal **`+10` Bonus Pull/hari** (Hari ke-1 `+2`, Hari ke-2 `+4`, ..., Hari ke-5 dst. `+10`).
- **Server-Side Gacha Engine, Rate Limit & Pity (`src/lib/gacha-rates.ts`, `src/lib/rate-limit.ts`, `src/actions/gacha.ts`):**
  - Base drop rate: **UR `0,3%`**, **SSR `1,5%`**, **SR `8,2%`**, **R `90,0%`**.
  - **Soft Pity:** mulai pull ke-**120**; **Hard Pity:** pull ke-**150** dijamin 100% UR.
  - **Sistem 50/50 Rate Up** terpisah per banner lewat `PityTracker`.
  - **Garansi 10-Pull:** minimal 1 kartu SR atau lebih tinggi per 10x pull.
  - **Rate Limit Pull (`PullRateLimit` di Neon PostgreSQL):** membatasi maks **20 permintaan / 60 detik** per pengguna dan **60 permintaan / 60 detik** per IP sebelum transaksi DB dijalankan, tanpa mengganggu permainan normal.
- **120 Karakter HD (25 Seri) & 7 Banner (5 Permanen + 2 Event Terbatas) (`prisma/seed.ts`, `src/lib/banner-schedule.ts`):**
  - **5 Banner Permanen:**
    - *Beyond Journey's End — Frieren Rate Up* (Rate Up: Frieren)
    - *Cursed Domain — Gojo & Sukuna Rate Up* (Rate Up: Satoru Gojo, Ryomen Sukuna)
    - *Grand Legends — Luffy, Levi & Tanjiro Rate Up* (Rate Up: Monkey D. Luffy, Levi Ackerman, Tanjiro Kamado)
    - *Shonen Legends — Naruto & Goku Rate Up* (Rate Up: Naruto Uzumaki, Son Goku)
    - *Unbound Heroes — Ichigo, Saitama, Gon & Asta Rate Up* (Rate Up: Ichigo Kurosaki, Saitama, Gon Freecss, Asta)
  - **2 Banner Event Terbatas & Rotasi (dengan kartu UR eksklusif banner event):**
    - *Event: Heroic Alchemy — Deku & Edward Elric Rate Up* (UR Eksklusif: Izuku Midoriya, Edward Elric)
    - *Event: Kinetic Rush — Shoyo Hinata & Mob Rate Up* (UR Eksklusif: Shoyo Hinata, Shigeo "Mob" Kageyama)
  - **7 Seri Baru v4:** *My Hero Academia*, *Fullmetal Alchemist: Brotherhood*, *Haikyuu!!*, *Mob Psycho 100*, *Blue Lock*, *Kaiju No. 8*, *Bocchi the Rock!*, ditambah 5 kartu pelengkap seri lama.
  - Seluruh **127 aset gambar HD** (120 kartu + 7 banner) berada di `public/cards/` dan terdokumentasi di `assets-downloads/ASSETS.md`.
- **Audio SFX & Musik Latar BGM Sintesis Web Audio API (`src/lib/sound.ts`, `BgmController.tsx`):**
  - Musik latar ambient tenang disintesis 100% lewat Web Audio API pada halaman `/` dan `/gacha`, berhenti saat tab tidak aktif (`visibilitychange`), dan dikendalikan bersama seluruh SFX oleh satu tombol mute global di `Navbar`.
- **Misi Harian & Achievement (`src/lib/missions.ts`, `src/actions/missions.ts`, `/missions`):**
  - 3 Misi Harian reset 00:00 WIB (pull 1x, 10x, 30x → total maks `+6 Bonus Pull/hari`) dan 9 Achievement jangka panjang (total pull, kartu unik, SSR/UR unik, streak 7 hari) dengan proteksi transaksi anti *double-claim*.
- **Profil Publik / Showcase (`src/actions/profile.ts`, `/profile/[id]`, `PublicProfileView.tsx`):**
  - Bersifat **opt-in** (`isProfilePublic: false` default). Pengguna dapat mengaktifkan profil publik, menulis bio singkat (maks 160 karakter), dan menyematkan hingga 6 kartu favorit dari inventaris tanpa pernah mengekspos email.
- **Leaderboard Koleksi (`src/lib/leaderboard.ts`, `/leaderboard`, `LeaderboardTable.tsx`):**
  - Papan peringkat kolektor berdasarkan kartu unik terbanyak (tie-breaker UR unik, SSR unik, total salinan) dengan nama tampilan (tanpa email) dan tautan ke `/profile/[id]` khusus bagi profil yang dibuka ke publik.
- **Kartu Holografik 3D Touch-First, Foil SSR Beranimasi & Bagikan UR/SSR (`HoloCard.tsx`, `CardPreviewModal.tsx`, `src/lib/share-card.ts`):**
  - Desain frame bertingkat per rarity (`R`, `SR`, `SSR` border emas beranimasi, `UR` border prismatik beranimasi), flip 3D dua sisi, touch-drag 3D tilt, tombol **Lihat di Inventaris**, dan tombol **Bagikan** eksklusif untuk **UR** & **SSR**.
- **Halaman Lengkap:**
  - `/` — Landing page dinamis dengan jumlah kartu/seri aktual, showcase banner aktif & event terbatas, dan footer global.
  - `/gacha` — Tab banner permanen & event terbatas (dengan badge durasi tersisa), panel kuota + countdown reset WIB + bonus pull + streak, 1x/10x Pull, indikator Pity, dan modal Detail Drop Rate.
  - `/inventory` — Mode **Koleksiku** dan **Katalog (120)**, progres per seri, filter & sortir, panel pengaturan **Profil Publik & Showcase**, serta pin/unpin hingga 6 kartu favorit.
  - `/missions` — Misi Harian WIB & Achievement Kolektor lengkap dengan progress bar dan tombol klaim Bonus Pull.
  - `/leaderboard` — Podium top 3 dan tabel/kartu peringkat kolektor responsif.
  - `/profile/[id]` — Halaman showcase kolektor (publik opt-in atau tampilan privat).
  - `/history` — Riwayat pull kronologis (zona waktu WIB, paginasi 20 entri/halaman, filter Rarity & Banner, statistik koleksi).
  - `/login` & `/privacy` — Autentikasi Google OAuth (Better Auth) dan Kebijakan Privasi.

## Cara Menjalankan di Lokal

1. **Instal dependensi:**
   ```bash
   npm install
   ```

2. **Siapkan variabel lingkungan (`.env.local`):**
   Salin `.env.example` ke `.env.local` lalu isi nilainya (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).

3. **Sinkronkan skema Prisma & isi data seed aditif v4:**
   > Catatan: Selalu buat backup database sebelum `prisma db push` atau `prisma db seed`. Jangan gunakan `--accept-data-loss` pada database produksi yang sudah memiliki data pengguna.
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

## Operasional Produksi: Publikasi Google OAuth

Agar seluruh pengguna Google (di luar daftar *Test Users* pengembangan) dapat masuk secara terbuka di produksi:
1. Buka **Google Cloud Console → Google Auth Platform → Clients** dan pastikan:
   - Authorized JavaScript Origins memuat `https://gacha-kartu-anime.vercel.app`
   - Authorized Redirect URIs memuat `https://gacha-kartu-anime.vercel.app/api/auth/callback/google`
2. Pada **Google Auth Platform → Data Access**, pastikan hanya *non-sensitive scopes* (`openid`, `email`, `profile`) yang digunakan.
3. Pada **Google Auth Platform → Audience**, klik **Publish App** untuk mengubah status dari *Testing* menjadi **In Production**.
