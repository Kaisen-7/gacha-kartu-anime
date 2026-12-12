# AnimeCard Gacha — Website Gacha Kartu Anime (v6)

Aplikasi web gacha kartu anime berbasis **Next.js 16.5 (App Router, TypeScript, Cache Components)**, **Tailwind CSS v4**, **Prisma ORM (PostgreSQL / Neon)**, **Better Auth (Google OAuth)**, dan **Motion (`motion/react`)**.

Seluruh perhitungan RNG (`node:crypto` `randomInt`), kuota harian WIB (`Asia/Jakarta`), konversi duplikat ke *Bonus Pull*, bonus *Streak Harian*, sistem *pity* (Soft Pity pull ke-120, Hard Pity pull ke-150), mekanik 50/50 *Rate Up*, garansi minimal 1 SR pada 10-pull, klaim misi/achievement, dan pembaruan inventaris + riwayat pull dijalankan di sisi server (`src/actions/gacha.ts`, `src/actions/missions.ts`) dalam satu `prisma.$transaction` dengan row lock `SELECT ... FOR UPDATE`.

## Fitur Utama v6

- **Event Natal 2026 & Tahun Baru 2027:** 4 kartu Edisi Natal eksklusif (Frieren UR, Yor Forger UR, Fern SSR, Satoru Gojo SSR) di banner Natal 19 Desember 2026–5 Januari 2027, dilanjutkan banner Tahun Baru 6–24 Januari 2027 (rate-up Tanjiro UR, Luffy UR, Jinwoo SSR, Rengoku SSR). Banner event aktif otomatis sesuai jadwal, dan jadwal event berikutnya tampil di beranda serta halaman gacha.
- **Kalender Hadiah Login 7 Hari:** klaim harian akumulatif (bolong sehari tidak reset) dengan total +35 bonus pull per siklus, hadiah terbesar di hari ke-7.
- **Hadiah Set Seri Berjenjang:** melengkapi semua kartu satu seri memberi bonus pull satu kali mengikuti ukuran dan kelangkaan seri, plus lencana "Set Lengkap" di inventaris dan profil publik.
- **Wishlist / Spark:** pilih satu UR target di banner yang sedang dibuka; setiap pull menambah poin spark di banner itu, dan di 300 poin kartu target bisa diklaim. Klaim spark tidak menyentuh pity 120/150 maupun 50/50.
- **Kartu UR Beranimasi:** lapisan foil prismatik, garis holografik, dan micro-sparkle bergerak mengikuti tilt; `prefers-reduced-motion` mematikan geraknya.
- **PWA & Logo:** situs bisa dipasang ke layar utama HP (manifest + ikon 192/512/maskable), dengan logo kartu holografik di navbar, favicon, dan apple icon.
- **Meter Keberuntungan & Follow Teman:** rate UR/SSR aktual dibanding rate resmi di halaman riwayat, serta mengikuti profil publik pemain lain dan membandingkan koleksi di tab Teman Diikuti pada leaderboard.
- **Pipeline Promosi Draf AniList (`scripts/promote-draft.ts`):** mode dry-run sebagai default; `--apply` hanya berjalan bila seluruh validasi lulus (audit gambar, file JPEG valid, ID belum terdaftar, sumber tercatat di `docs/assets.md`).

## Fitur Utama v5

- **F1 — Pencarian Kartu di Inventaris & Mode Katalog (`InventoryGrid.tsx`):**
  - Pencarian *real-time* (*case-insensitive* substring) berdasarkan nama karakter atau seri pada tab **Koleksiku** maupun **Katalog (124)**, terintegrasi dengan filter Rarity, Seri, dan urutan sortir tanpa menghilangkan penanda grayscale `"Belum Dimiliki"`.
- **F2 — Unduh Gambar Hasil Pull via HTML5 Canvas API (`src/lib/pull-image.ts`, `SummonAnimation.tsx`):**
  - Ekspor PNG murni di sisi klien tanpa library eksternal: layout portrait `720×1080` untuk 1x pull dan grid `5×2` landscape `1600×1060` untuk 2–10x pull, lengkap dengan branding **AnimeCard Gacha**, judul banner, waktu pull **WIB**, bingkai warna sesuai rarity, dan badge `BARU` — tanpa memuat email atau data akun sensitif.
- **F3 — Tautan Publik Hasil Pull Opt-In & Dapat Dicabut (`src/actions/shared-pull.ts`, `/pull/[token]`, `SharedPullView.tsx`):**
  - Tombol **Bagikan Tautan** di ringkasan summon membuat tautan bertoken acak (`base64url`) yang diverifikasi dari `PullHistory` di server (anti-spoofing), dapat dibuka tamu tanpa login secara read-only (hanya menampilkan batch pull tersebut + nama tampilan, tanpa email), serta dapat dicabut kapan saja oleh pemilik (`isRevoked`).
- **F4 — Halaman Wiki / Detail Karakter (`/cards/[id]`, `CardDetailView.tsx`, `CardPreviewModal.tsx`):**
  - Halaman detail karakter terbuka untuk tamu maupun pengguna login berisi kartu 3D interaktif, deskripsi karakter Bahasa Indonesia, status terbatas/permanen, daftar banner aktif & penanda Rate Up, status kepemilikan sendiri, statistik jumlah kolektor aman-privasi, serta navigasi kartu lain dari seri yang sama.
- **F5 — Animasi Summon Bertingkat per Rarity, Tombol Lewati & Reduced Motion (`SummonAnimation.tsx`):**
  - Efek aura dan reveal berbeda untuk setiap rarity (`R` biru tenang, `SR` ungu + pulse ring, `SSR` emas + double ring + kilatan cahaya + partikel bintang, `UR` prismatik + 2 cincin orbital + burst partikel + banner `ULTRA RARE SUMMON!!`), tombol **Lewati** selalu tampil (≥ `44×44 px`), dan dukungan `useReducedMotion()`.
- **F6 — Skrip CLI Importer Draf Kandidat AniList (`scripts/import-anilist.ts`, `scripts/drafts/README.md`):**
  - Skrip standalone Node.js tanpa library eksternal untuk mengambil draf kandidat karakter dari AniList GraphQL API dengan penghormatan rate limit dan deteksi duplikasi terhadap `prisma/seed.ts`. Hanya menulis draf lokal ke `scripts/drafts/` tanpa menyentuh database, seed, maupun `public/cards/`.

## Fitur Inti v4 (Dipertahankan Penuh)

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
  - Aset gambar HD kartu dan banner berada di `public/cards/` dan terdokumentasi di `docs/assets.md`.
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
  - `/inventory` — Mode **Koleksiku** dan **Katalog (124)**, pencarian nama karakter/seri, progres per seri, filter & sortir, tautan detail karakter, panel pengaturan **Profil Publik & Showcase**, serta pin/unpin hingga 6 kartu favorit.
  - `/cards/[id]` — Halaman wiki/detail karakter interaktif (terbuka untuk tamu & pengguna login).
  - `/pull/[token]` — Halaman publik read-only hasil pull opt-in bertoken acak (dapat dicabut pemilik).
  - `/missions` — Misi Harian WIB & Achievement Kolektor lengkap dengan progress bar dan tombol klaim Bonus Pull.
  - `/leaderboard` — Podium top 3 dan tabel/kartu peringkat kolektor responsif.
  - `/profile/[id]` — Halaman showcase kolektor (publik opt-in atau tampilan privat).
  - `/history` — Riwayat pull kronologis (zona waktu WIB, paginasi 20 entri/halaman, filter Rarity & Banner, statistik koleksi).
  - `/login` & `/privacy` — Autentikasi Google OAuth (Better Auth) dan Kebijakan Privasi.

## Struktur Repo

```text
src/            Kode aplikasi (App Router, actions, components, lib)
prisma/         Skema Prisma dan seed kartu/banner
public/         Aset statis (public/cards/ berisi gambar kartu & banner)
scripts/        Skrip CLI (import/promosi draf AniList)
docs/assets.md  Catatan sumber dan hak cipta aset gambar
docs/plans/     Arsip brief dan rencana pengembangan (v2–v6, UI, responsif)
```

## Cara Menjalankan di Lokal

1. **Instal dependensi:**
   ```bash
   npm install
   ```

2. **Siapkan variabel lingkungan (`.env.local`):**
   Salin `.env.example` ke `.env.local` lalu isi nilainya (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).

3. **Sinkronkan skema Prisma & isi data seed aditif:**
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
