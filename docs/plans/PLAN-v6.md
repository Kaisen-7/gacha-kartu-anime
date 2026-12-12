# PLAN v6 — Pengembangan Penuh AnimeCard Gacha

**Tanggal Rencana:** 2026-12-12 WIB  
**Target Kritis:** Fase 1 (Event Natal 2026 & Rotasi Banner Otomatis) rilis **sebelum 20 Desember 2026** (target deploy lokal & produksi: **17–18 Desember 2026**).  
**Library Baru:** **Tidak ada (0 dependensi baru).** Seluruh 9 fitur memakai stack eksisting (Next.js 16.5.0 dengan `cacheComponents: true`, React 19, Prisma 6.19.3, Motion 15, Tailwind v4, Lucide).  
**Batasan Keras yang Dipatuhi:** Tanpa trading, tanpa card battle, tanpa shop/top-up/uang asli; seluruh perubahan skema DB & seed bersifat aditif; backup Neon wajib sebelum `prisma db push`; gambar baru diunduh dari internet (bukan AI) + audit visual + tercatat di `assets-downloads/ASSETS.md`; `node_modules/next/dist/docs/` wajib dibaca agen pelaksana sebelum menulis kode tiap fase.

---

## 0. Ringkasan Temuan Audit Kode (Ground Truth)

- **Jadwal Banner Sudah Sebagian Otomatis:** `src/lib/banner-schedule.ts` (`buildActiveBannerWhere`) sudah memfilter `isActive: true`, `startDate <= now`, dan `endDate = null OR endDate > now` di `/`, `/gacha`, `/cards/[id]`, dan `pullGacha`. Kekurangannya: belum ada query/UI banner *upcoming*, filter riwayat di `src/app/history/page.tsx#L90-L94` hanya memfilter `isActive: true` (berisiko membocorkan banner masa depan), dan `exclusiveToBannerId` di `prisma/seed.ts#L13` hanya mendukung 1 banner (belum array untuk rerun/rotasi).
- **Interaksi Kartu Eksklusif Event vs Set Seri:** Saat ini 4 kartu UR (*Izuku Midoriya*, *Edward Elric*, *Shoyo Hinata*, *Shigeo "Mob" Kageyama*) bersifat `exclusiveToBannerId` pada 2 banner event yang berakhir 25 Des 2026 dan 10 Jan 2027. Jika fitur Hadiah Set Seri tidak memperhitungkan nasib kartu eksklusif event, pemain baru setelah 10 Jan 2027 akan terkunci permanen dari penyelesaian 4 seri tersebut.
- **Pola Anti Double-Claim Sudah Solid:** `src/actions/missions.ts#L124-L204` memakai `prisma.$transaction` + `SELECT ... FROM "User" FOR UPDATE` + unique constraint + penanganan Prisma `P2002`. Fase 2 akan mereplikasi pola yang persis sama.
- **Performa Grid & Reduced Motion:** `src/components/gacha/HoloCard.tsx#L283-L287` sudah memisahkan `variant="grid"` (ringan, `holo-card-grid` dengan `contain: layout style paint`, tanpa tilt/sheen) vs `variant="reveal" | "preview"` (interaktif penuh) serta menghormati `useReducedMotion()` dan `@media (prefers-reduced-motion: reduce)` di `src/app/globals.css#L286-L300`.

---

## 1. Pembagian Fase & Alasannya

Sembilan item di `BRIEF-v6.md` dibagi menjadi **6 Fase independen**. Setiap fase dapat dieksekusi, diverifikasi lokal, disetujui Master, lalu di-deploy terpisah tanpa saling memblokir.

| Fase | Item Brief | Target / Urutan | Perubahan Skema DB | Alasan Pengelompokan & Urutan |
| :--- | :--- | :--- | :--- | :--- |
| **Fase 1** | **#1** Event Natal/Tahun Baru + Rotasi Banner Event Otomatis | **Wajib Pertama** (≤ 18 Des 2026) | **Tidak ada** (memakai `Banner.startDate` & `endDate` yang sudah ada) | Terikat tenggat kalender keras (< 20 Des 2026). Tanpa migrasi DB sehingga risiko deploy minimal dan cepat rilis. |
| **Fase 2** | **#3** Hadiah Penyelesaian Set Seri + **#4** Kalender Hadiah Login 7 Hari | Kedua | **Aditif:** 2 tabel klaim (`UserSeriesSetClaim`, `UserLoginCalendarClaim`) | Keduanya adalah fitur retensi berbasis klaim `+bonusPulls` dengan pola transaksi `FOR UPDATE` + unique constraint yang identik; cukup 1 siklus backup Neon + `db push`. Tidak menyentuh RNG `pullGacha`. |
| **Fase 3** | **#5** Wishlist / Spark System | Ketiga | **Aditif:** 1 tabel (`BannerSparkTracker`) atau kolom aditif pada `PityTracker` | Menyentuh jalur transaksi paling kritis (`pullGacha`, pity 120/150, 50/50). Diisolasi dalam fase tersendiri agar pengujian regresi matematika & concurrency maksimal. |
| **Fase 4** | **#6** Kartu UR Beranimasi + **#7** PWA | Keempat | **Tidak ada** | Keduanya murni frontend/Next.js App Router (CSS/Motion + `manifest.ts` + SW + ikon). Tanpa risiko DB, verifikasi fokus visual, FPS grid, `prefers-reduced-motion`, dan installability HP. |
| **Fase 5** | **#8** Meter Keberuntungan / Statistik Personal + **#9** Follow Teman | Kelima | **Aditif:** 1 tabel (`UserFollow`) | Keduanya berpusat pada analitik pemain & interaksi sosial di `/history`, `/profile/[id]`, dan `/leaderboard`. Meter Keberuntungan murni agregasi baca `PullHistory`. |
| **Fase 6** | **#2** Pipeline Promosi Draf AniList ke Seed | Keenam (independen, bisa paralel) | **Tidak ada** | Tooling CLI lokal di `scripts/` untuk ekspansi katalog masa depan. Tidak memengaruhi runtime pengguna live dan tidak bergantung pada koneksi VM ke AniList. |

---

## 2. Langkah Atomik Berurutan per Fase

### FASE 1 — Event Natal 2026 & Rotasi Banner Event Otomatis (Item #1)

**Perubahan Skema DB:** Tidak ada. `Banner.startDate` dan `Banner.endDate` sudah tersedia di `prisma/schema.prisma#L105-L117`.

- **Langkah 1.1 — Perluas Helper Jadwal & Rotasi Banner**
  - *File disentuh:* `src/lib/banner-schedule.ts`
  - *Perubahan konkret:* Tambah helper `buildUpcomingBannerWhere(now)` (`isActive: true`, `startDate: { gt: now }`), `buildStartedBannerWhere(now)` (`startDate: { lte: now }` — untuk filter riwayat agar banner terjadwal masa depan tidak bocor), `formatBannerStartsIn(startDateIso, now)`, dan `getBannerLifecycleStatus(banner, now)` (`"upcoming" | "active" | "ended"`).
- **Langkah 1.2 — Kurasi, Unduh & Audit Visual Aset Event Natal**
  - *File disentuh:* `public/cards/*-xmas-*.jpg`, `public/cards/banner-event-christmas-2026.jpg`, `public/cards/banner-event-newyear-2027.jpg` (bila banner Tahun Baru dijadwalkan sekaligus), `assets-downloads/ASSETS.md`
  - *Perubahan konkret:* Unduh gambar dari internet (Safebooru `rating:safe` / sumber resmi, **bukan AI**), konversi ke JPEG 50 KB–1,5 MB bila perlu, buat contact sheet audit visual satu per satu sesuai aturan kelayakan ketat (tanpa pengecualian anak di bawah umur), lalu catat seluruh sumber, dimensi, dan hak cipta di `assets-downloads/ASSETS.md`.
- **Langkah 1.3 — Seed Aditif Event Natal, Jadwal Rotasi Tahun Baru & Nasib Event Lama**
  - *File disentuh:* `prisma/seed.ts`
  - *Perubahan konkret:* Ubah `SeedCard.exclusiveToBannerId?: string` menjadi `exclusiveToBannerIds?: string[]` agar mendukung rerun/rotasi. Tambahkan kartu edisi terbatas Natal + `banner-event-christmas-2026` (aktif otomatis mulai jadwal Natal hingga awal Jan 2027) + 1 banner event rotasi berikutnya (`banner-event-newyear-2027`, `startDate` tepat saat pergantian jadwal, menggunakan UR/SSR pilihan sehingga transisi terjadi otomatis tanpa intervensi manual). Terapkan kebijakan nasib 2 banner event lama sesuai keputusan Master di Bagian 3 (#2). Seed tetap `upsert` aditif tanpa menghapus data pemain.
- **Langkah 1.4 — Integrasi UI Rotasi & Kebocoran Filter Riwayat**
  - *File disentuh:* `src/app/page.tsx`, `src/app/gacha/page.tsx`, `src/app/history/page.tsx`
  - *Perubahan konkret:*
    - Di `/` dan `/gacha`, query maksimal 2 banner `buildUpcomingBannerWhere(now)` dan tampilkan strip ringkas *"Jadwal Event Berikutnya"* (judul, tanggal mulai WIB, countdown mulai) — non-interaktif untuk pull.
    - Di `/history`, ganti filter banner dari `{ isActive: true }` menjadi `buildStartedBannerWhere(now)` agar banner masa depan belum muncul di dropdown filter.
- **Langkah 1.5 — Perbarui Tampilan BannerView untuk Badge Rotasi**
  - *File disentuh:* `src/components/gacha/BannerView.tsx`
  - *Perubahan konkret:* Terima prop opsional `upcomingBanners` dan render strip kompak di bawah selector banner (responsif 360px–1920px, tanpa overflow).

---

### FASE 2 — Hadiah Penyelesaian Set Seri & Kalender Hadiah Login 7 Hari (Item #3 & #4)

**Perubahan Skema DB (Aditif — Backup Neon wajib sebelum `prisma db push`):**
Tambah 2 model di `prisma/schema.prisma` beserta relasinya pada `User`:
1. `UserSeriesSetClaim`: `id`, `userId`, `seriesName`, `rewardPulls`, `claimedAt`, `@@unique([userId, seriesName])`, `@@index([userId])`.
2. `UserLoginCalendarClaim`: `id`, `userId`, `cycleNumber` (Int, mulai 1), `dayIndex` (Int, 1..7), `wibDateKey` (String, `YYYY-MM-DD`), `rewardPulls`, `claimedAt`, `@@unique([userId, wibDateKey])` (maks 1 klaim/hari WIB), `@@unique([userId, cycleNumber, dayIndex])`, `@@index([userId, cycleNumber])`.

- **Langkah 2.1 — Skema DB Aditif**
  - *File disentuh:* `prisma/schema.prisma`
  - *Perubahan konkret:* Tambahkan `UserSeriesSetClaim` dan `UserLoginCalendarClaim` beserta relasi di `User`. Backup Neon, lalu jalankan `prisma db push` & `prisma generate`.
- **Langkah 2.2 — Pure Logic Set Seri & Kalender Login 7 Hari**
  - *File disentuh:* `src/lib/series-sets.ts` (baru), `src/lib/login-calendar.ts` (baru)
  - *Perubahan konkret:*
    - `series-sets.ts`: Fungsi murni `evaluateSeriesSets(catalogCards, ownedCardIds, claimedSeriesNames, activeBannerCardIds)` yang menghitung progres per seri, menentukan apakah seri lengkap (dengan aturan pengecualian kartu eksklusif event yang tidak aktif agar pemain tidak terkunci), menghitung besaran hadiah sesuai keputusan Master, serta status `"locked" | "claimable" | "claimed"`.
    - `login-calendar.ts`: Konstanta jadwal hadiah hari 1–7, fungsi murni `evaluateLoginCalendarState(claims, todayWibKey)` yang menghitung siklus aktif, hari berikutnya yang bisa diklaim hari ini, status tiap kotak 1–7 (`"claimed" | "claimable" | "upcoming"`), dan apakah hari ini sudah diklaim.
- **Langkah 2.3 — Server Actions Anti Double-Claim**
  - *File disentuh:* `src/actions/series-sets.ts` (baru), `src/actions/login-calendar.ts` (baru)
  - *Perubahan konkret:* Implementasikan `claimSeriesSetReward(seriesName)` dan `claimDailyLoginReward()` memakai pola identik `src/actions/missions.ts`: `prisma.$transaction` + `SELECT id, "bonusPulls" FROM "User" WHERE id = $1 FOR UPDATE`, validasi ulang syarat di server, insert record klaim unik, increment `bonusPulls`, tangkap `P2002` sebagai `ALREADY_CLAIMED`, dan `revalidatePath` (`/missions`, `/inventory`, `/gacha`, `/`, `/profile/[id]`).
- **Langkah 2.4 — UI Kalender Login 7 Hari di Halaman Misi**
  - *File disentuh:* `src/components/gacha/LoginCalendarCard.tsx` (baru), `src/components/gacha/MissionsView.tsx`, `src/app/missions/page.tsx`
  - *Perubahan konkret:* Tampilkan kartu kalender 7 hari visual (grid responsif 2–4 kolom di mobile, 7 kolom di desktop, Hari ke-7 disorot emas/prismatic) di bagian atas `/missions` dengan tombol klaim harian sekali klik dan feedback langsung.
- **Langkah 2.5 — UI Klaim Set Seri & Lencana di Inventaris dan Profil Publik**
  - *File disentuh:* `src/app/inventory/page.tsx`, `src/components/gacha/InventoryGrid.tsx`, [src/app/profile/[id]/page.tsx](src/app/profile/[id]/page.tsx), `src/components/gacha/PublicProfileView.tsx` *(dipecah menjadi 2 sub-commit: 2.5a Inventaris, 2.5b Profil Publik — masing-masing 2 file)*
  - *Perubahan konkret:*
    - **2.5a (Inventaris):** Tingkatkan bagian *"Progres per Seri"* di `src/components/gacha/InventoryGrid.tsx#L468-L502` agar menampilkan lencana *"Set Lengkap"* dan tombol *"Klaim +N Bonus Pull"* bila eligible.
    - **2.5b (Profil Publik):** Tampilkan daftar lencana *"Set Seri Lengkap"* (maksimal ringkas + badge jumlah) di `src/components/gacha/PublicProfileView.tsx` dari data `UserSeriesSetClaim` & kepemilikan saat ini.

---

### FASE 3 — Wishlist / Spark System (Item #5)

**Perubahan Skema DB (Aditif — Backup Neon wajib sebelum `prisma db push`):**
Tambah kolom aditif pada `PityTracker` di `prisma/schema.prisma#L144-L155`:
- `sparkTargetCardId String?` (relasi opsional ke `Card` dengan `onDelete: SetNull`, index di `sparkTargetCardId`)
- `sparkPoints Int @default(0)` (jumlah pull terakumulasi menuju ambang spark pada banner ini)

- **Langkah 3.1 — Skema DB Aditif & Konstanta Spark**
  - *File disentuh:* `prisma/schema.prisma`, `src/lib/gacha-rates.ts`
  - *Perubahan konkret:* Tambahkan `sparkTargetCardId` dan `sparkPoints` ke `PityTracker`. Backup Neon + `prisma db push`. Tambahkan `SPARK_THRESHOLD` (sesuai keputusan Master di Bagian 3 #3) dan helper murni `evaluateSparkProgress(...)` di `gacha-rates.ts`.
- **Langkah 3.2 — Server Action Pilih/Ganti Target Spark & Klaim Spark**
  - *File disentuh:* `src/actions/spark.ts` (baru)
  - *Perubahan konkret:*
    - `setBannerSparkTarget(bannerId, cardId)`: validasi sesi, validasi banner aktif, validasi `cardId` adalah kartu UR yang ada di `BannerCard` banner tersebut (dan bila target diganti, terapkan aturan reset/pertahankan sesuai keputusan Master), lalu upsert `PityTracker.sparkTargetCardId`.
    - `redeemBannerSpark(bannerId)`: transaksi atomik dengan `FOR UPDATE` pada `PityTracker`/`User`, cek `sparkPoints >= SPARK_THRESHOLD` dan `sparkTargetCardId != null`, kurangi `sparkPoints -= SPARK_THRESHOLD`, tambahkan kartu target ke `UserCard` (atau konversi duplikat bila sudah dimiliki), catat di `PullHistory`, dan `revalidatePath`.
- **Langkah 3.3 — Integrasi Akumulasi Spark di `pullGacha`**
  - *File disentuh:* `src/actions/gacha.ts`
  - *Perubahan konkret:* Di dalam transaksi `pullGacha`, setiap pull menambah `sparkPoints += count` (bila target sudah dipilih atau selalu terakumulasi per banner sesuai keputusan Master). Jika pemain mendapat kartu target secara natural sebelum mencapai ambang, terapkan aturan interaksi pity/spark sesuai keputusan Master. Kembalikan `sparkPoints` dan `sparkTargetCardId` pada `PullGachaResult`.
- **Langkah 3.4 — UI Panel Wishlist / Spark di Halaman Gacha**
  - *File disentuh:* `src/app/gacha/page.tsx`, `src/components/gacha/BannerView.tsx`, `src/components/gacha/SparkSelectorModal.tsx` (baru)
  - *Perubahan konkret:* Muat `sparkTargetCardId` dan `sparkPoints` bersama `pityByBanner`. Tampilkan progress bar Spark di panel Pity `src/components/gacha/BannerView.tsx#L321-L350`, tombol *"Pilih Target Spark"* (membuka `SparkSelectorModal` berisi daftar UR banner), tombol *"Klaim Kartu Target"* saat `sparkPoints >= SPARK_THRESHOLD`, dan penjelasan aturan Spark di modal *"Detail Drop Rate"*.

---

### FASE 4 — Kartu UR Beranimasi & PWA (Item #6 & #7)

**Perubahan Skema DB:** Tidak ada.

- **Langkah 4.1 — Lapisan Animasi & Parallax Tilt Khusus UR (Gambar Datar)**
  - *File disentuh:* `src/components/gacha/HoloCard.tsx`, `src/app/globals.css`
  - *Perubahan konkret:* Khusus `rarity === "UR"` dan `variant !== "grid"` (hanya di `reveal` dan `preview` — grid 120+ kartu tetap 100% ringan tanpa jank):
    - Tambahkan lapisan **parallax depth**: artwork datar sedikit `scale(1.06)` dengan `translateX/Y` berlawanan arah tilt (`±6px` via `useTransform` dari `rotateY`/`rotateX`), sementara lapisan foil holografik, garis prismatik, dan partikel bintang tipis bergerak searah tilt (`±10px`) menciptakan ilusi kedalaman 3 lapis dari satu gambar datar.
    - Tambahkan overlay *micro-sparkle* CSS (6–8 titik cahaya ringan) + *prismatic edge refraction* di border UR.
    - Pastikan semua lapisan dimatikan total bila `prefersReducedMotion` aktif.
- **Langkah 4.2 — Aset Ikon PWA (Diturunkan dari Logo Brand)**
  - *File disentuh:* `public/icons/icon-192.png` (baru), `public/icons/icon-512.png` (baru), `public/icons/icon-maskable-512.png` (baru), `src/app/apple-icon.png` (baru)
  - *Perubahan konkret:* Turunkan desain ikon langsung dari logo kotak gradien `amber-400 -> rose-500 -> indigo-500` + ikon Sparkles yang ada di `src/components/ui/Navbar.tsx#L97-L99` menjadi PNG tajam (192×192, 512×512, maskable 512×512 dengan safe-zone padding 20%, dan apple-touch-icon 180×180).
- **Langkah 4.3 — Web App Manifest, Service Worker Minimal & Metadata Layout**
  - *File disentuh:* `src/app/manifest.ts` (baru), `public/sw.js` (baru), `src/app/layout.tsx`, `src/components/ui/PwaRegister.tsx` (baru)
  - *Perubahan konkret:*
    - `manifest.ts`: Nama `"AnimeCard Gacha"`, `short_name: "AnimeGacha"`, `display: "standalone"`, `theme_color: "#020617"`, `background_color: "#020617"`, `start_url: "/gacha"`, daftar ikon dari Langkah 4.2.
    - `public/sw.js`: Service worker ringan (<60 baris), strategi *network-first* untuk dokumen/halaman, *cache-first* hanya untuk `/icons/*` dan aset statis publik berversi, **skip total** untuk `/api/*`, request `POST` (Server Actions), dan halaman auth `/login` agar tidak pernah merusak sesi atau data gacha.
    - `PwaRegister.tsx`: Client component minimal di `RootLayout` yang mendaftarkan `/sw.js` di produksi (`navigator.serviceWorker.register('/sw.js')`) tanpa banner pop-up agresif.

---

### FASE 5 — Meter Keberuntungan / Statistik Personal & Follow Teman (Item #8 & #9)

**Perubahan Skema DB (Aditif — Backup Neon wajib sebelum `prisma db push`):**
Tambah 1 model di `prisma/schema.prisma` beserta relasi `following` & `followers` di `User`:
- `UserFollow`: `id`, `followerId`, `followingId`, `createdAt`, `@@unique([followerId, followingId])`, `@@index([followerId])`, `@@index([followingId])`.

- **Langkah 5.1 — Skema DB Aditif untuk Follow**
  - *File disentuh:* `prisma/schema.prisma`
  - *Perubahan konkret:* Tambahkan model `UserFollow` dengan cascade delete pada kedua relasi `User`. Backup Neon + `prisma db push` + `prisma generate`.
- **Langkah 5.2 — Pure Logic & Query Meter Keberuntungan / Statistik Personal**
  - *File disentuh:* `src/lib/luck-stats.ts` (baru)
  - *Perubahan konkret:* Fungsi `computeLuckStats(input)` yang menghitung dari data `PullHistory`:
    - Rate aktual UR & SSR vs rate resmi (`0,3%` dan `1,5%`, plus catatan pengaruh soft/hard pity untuk UR),
    - Rata-rata jarak pull antar-UR,
    - Seri & banner paling sering di-pull,
    - Predikat keberuntungan netral-playful (hanya aktif bila `totalPulls >= 30`, agar tidak menyesatkan pada sampel kecil).
- **Langkah 5.3 — Integrasi Meter Keberuntungan di Halaman Riwayat**
  - *File disentuh:* `src/app/history/page.tsx`, `src/components/gacha/LuckMeterPanel.tsx` (baru), `src/components/gacha/PullHistoryList.tsx`
  - *Perubahan konkret:* Tambah query agregasi ringan (`groupBy` berdasarkan `cardId`/`bannerId` atau join series via raw SQL terparameterisasi) di `history/page.tsx` dan tampilkan `LuckMeterPanel` (collapsible atau ringkas di atas daftar riwayat).
- **Langkah 5.4 — Server Actions Follow/Unfollow dengan Guard Privasi Ketat**
  - *File disentuh:* `src/actions/follow.ts` (baru)
  - *Perubahan konkret:*
    - `toggleFollowUser(targetUserId)`: tolak follow diri sendiri, verifikasi `targetUser.isProfilePublic === true` sebelum membuat follow baru (unfollow selalu diizinkan walau target baru saja mengubah profil ke privat), tangkap `P2002` secara idempoten, `revalidatePath` (`/profile/[id]`, `/leaderboard`, `/following`).
    - Query helper `getFollowedPublicProfiles(viewerId)`: **selalu** memfilter `following: { isProfilePublic: true }` dan **tidak pernah** memilih kolom `email` (mematuhi privasi mutlak bila seorang teman mematikan `isProfilePublic`).
- **Langkah 5.5 — UI Tombol Follow di Profil Publik & Daftar Teman yang Diikuti**
  - *File disentuh:* [src/app/profile/[id]/page.tsx](src/app/profile/[id]/page.tsx), `src/components/gacha/PublicProfileView.tsx`, `src/app/leaderboard/page.tsx`, `src/components/gacha/LeaderboardTable.tsx` *(dipecah 2 sub-langkah: 5.5a Profil Publik, 5.5b Tab "Diikuti" di Leaderboard)*
  - *Perubahan konkret:*
    - **5.5a:** Tambahkan tombol *"Ikuti / Mengikuti"* di header `src/components/gacha/PublicProfileView.tsx` (hanya tampil untuk pengunjung terautentikasi saat `!isOwner && profile.isProfilePublic`).
    - **5.5b:** Tambahkan tab/filter *"Semua Kolektor"* vs *"Teman Diikuti"* di `/leaderboard` sehingga pengguna bisa langsung membuka showcase & membandingkan koleksi teman yang diikuti tanpa menambah menu baru di Navbar.

---

### FASE 6 — Pipeline Promosi Draf AniList ke Seed (Item #2)

**Perubahan Skema DB:** Tidak ada.

- **Langkah 6.1 — Skrip Validasi & Generator Promosi Draf**
  - *File disentuh:* `scripts/promote-draft.ts` (baru)
  - *Perubahan konkret:* CLI Node.js murni (tanpa library baru): `node scripts/promote-draft.ts --draft scripts/drafts/anilist-<slug>.json [--apply]`.
    - Mode default adalah `--dry-run` (read-only).
    - Memvalidasi setiap kandidat berstatus disetujui: seluruh 8 flag `masterAuditChecklist` harus `true`, file JPEG tujuan benar-benar ada di `public/cards/`, valid header JPEG (`FF D8 FF`) & ukuran 50 KB–1,5 MB, ID belum duplikat di `prisma/seed.ts`, dan nama file sudah tercatat di `assets-downloads/ASSETS.md`.
    - Jika semua lolos dan `--apply` diberikan: membuat backup `prisma/seed.ts.bak` lalu menyisipkan entri `SeedCard` secara aditif ke `SEED_CARDS` sebelum penutup array.
- **Langkah 6.2 — Pembaruan Panduan Kurasi & Contoh Draf Uji**
  - *File disentuh:* `scripts/drafts/README.md`
  - *Perubahan konkret:* Dokumentasikan alur 3 tahap (`import-anilist.ts` di koneksi lokal Master → audit gambar & catat `ASSETS.md` → `promote-draft.ts --dry-run` → `--apply` → `npx prisma db seed`), lengkap dengan contoh format flag persetujuan.

---

## 3. Tujuh Keputusan Desain (Opsi A vs Opsi B & Analisis Ekonomi)

### Basis Ekonomi Saat Ini (Terukur dari Kode)
- **Kuota harian:** 100 pull/hari (reset 00:00 WIB).
- **Misi harian:** +6 Bonus Pull/hari (1+2+3).
- **Streak harian:** +2 s.d. +10 Bonus Pull/hari (+50 minggu pertama, +70/minggu selanjutnya).
- **Konversi duplikat:** R +20, SR +100, SSR +500, UR +1500 poin (100 poin = +1 Bonus Pull). Pada akun matang (mayoritas R/SR sudah dimiliki), 100 pull menghasilkan ~3.700–4.850 poin duplikat (+37 s.d. +48 Bonus Pull). Dengan efek *compounding* (bonus pull menghasilkan duplikat lagi), **pemain aktif matang efektif melakukan ~175–190 pull/hari (~1.250–1.330 pull/minggu)**.
- **Pity saat ini:** Soft pity 120, Hard pity 150, 50/50 Rate Up (~1 UR rata-rata per 125–130 pull).

---

### Keputusan 1 — Urutan Fase Eksekusi & Isi Fase
- **Opsi A (6 Fase, Event Natal Duluan — Rekomendasi):** Fase 1 (Event Natal + Rotasi) → Fase 2 (Set Seri + Kalender Login) → Fase 3 (Spark) → Fase 4 (UR Beranimasi + PWA) → Fase 5 (Meter Keberuntungan + Follow) → Fase 6 (Pipeline AniList).
- **Opsi B (3 Rilis Besar / Bundled):** Rilis 1 (Natal + Kalender + Set Seri), Rilis 2 (Spark + UR Beranimasi + PWA), Rilis 3 (Stats + Follow + Pipeline).
- **Rekomendasi:** **Opsi A**.
- **Alasan:** Hari ini 12 Des 2026 (tinggal 8 hari sebelum 20 Des). Opsi A memisahkan Fase 1 tanpa migrasi DB sama sekali sehingga Event Natal pasti rilis tepat waktu; sementara Spark diisolasi sendiri di Fase 3 agar risiko regresi RNG/pity tidak menunda fitur lain.

### Keputusan 2 — Desain Event Natal 2026 & Nasib 2 Banner Event Lama
- **Opsi A (Ringkas — 4 Kartu Natal + Arsip Event Lama):**
  - **Kartu baru (4):** 2 UR eksklusif banner Natal (*Frieren — Edisi Natal*, *Yor Forger — Edisi Natal*) + 2 SSR edisi Natal (*Fern — Edisi Natal*, *Satoru Gojo — Edisi Natal*), seri `"Edisi Natal 2026"` agar tidak mengunci set seri reguler.
  - **Jadwal:** Mulai **19 Des 2026 00:00 WIB** – berakhir **5 Jan 2027 23:59 WIB** (18 hari). Banner rotasi berikutnya (*Tahun Baru 2027*) otomatis mulai **6 Jan 2027 00:00 WIB** – **24 Jan 2027 23:59 WIB**.
  - **Nasib 2 banner event lama (berakhir 25 Des 2026 & 10 Jan 2027):** Kartu UR eksklusifnya (*Deku, Edward, Shoyo, Mob*) **masuk arsip event (tidak masuk banner permanen)** dan kembali saat banner rerun di masa depan; status kepemilikan pemain tetap utuh.
- **Opsi B (Lebih Besar — 6 Kartu Natal + Migrasi Event Lama ke Permanen):**
  - **Kartu baru (6):** 2 UR + 2 SSR + 2 SR bertema Natal/musim dingin (semua karakter dewasa/SMA berpakaian mantel musim dingin lengkap).
  - **Jadwal:** Mulai **18 Des 2026 00:00 WIB** – berakhir **4 Jan 2027 23:59 WIB**.
  - **Nasib 2 banner event lama:** Setelah berakhir, 4 UR eksklusifnya dipindahkan ke pool banner permanen (tanpa Rate Up) agar pemain baru tetap bisa melengkapi seri *MHA, FMA:B, Haikyuu!!, Mob Psycho 100*.
- **Rekomendasi:** **Opsi A** untuk jumlah kartu & jadwal (4 kartu HD lebih cepat diaudit visual secara ketat sebelum 18 Des, seluruh karakter terpilih dewasa/non-minor dengan banyak art musim dingin SFW), **dipadukan dengan arsip event** (menjaga nilai eksklusivitas banner event sesuai janji *"4 UR eksklusif hanya di banner event-nya"* di brief, sambil mengecualikan kartu eksklusif event yang sedang tidak aktif dari syarat Set Seri di Fase 2).

### Keputusan 3 — Mekanik Wishlist / Spark
- **Opsi A (Ambang 250 Pull, Per Banner, Reset Saat Dapat Target):**
  - Ambang: **250 pull** per banner.
  - Cakupan: Per banner (`PityTracker`), hanya untuk kartu **UR** pada banner tersebut.
  - Interaksi: Terpisah dari pity 120/150 dan 50/50 (pity tetap berjalan normal). Jika mendapat kartu target secara natural sebelum 250 pull, `sparkPoints` reset ke 0. Target bisa diganti kapan saja, tetapi mengganti target mereset `sparkPoints` ke 0.
- **Opsi B (Ambang 300 Pull, Per Banner, Poin Tidak Reset Sampai Diklaim — Rekomendasi):**
  - Ambang: **300 pull** per banner (tepat setara 2× Hard Pity).
  - Cakupan: Per banner (`PityTracker`), berlaku untuk memilih **1 UR spesifik** di banner tersebut (sangat berguna untuk banner multi-UR seperti *Unbound Heroes* yang punya 4 UR Rate Up).
  - Interaksi: **Independen dari pity 120/150 & 50/50** (klaim spark tidak mereset pity, dan mendapat UR dari RNG tidak menghapus poin spark). Pemain boleh mengganti target kapan saja tanpa kehilangan `sparkPoints` yang sudah dikumpulkan di banner tersebut (poin baru berkurang `-300` saat tombol *"Klaim Spark"* ditekan).
- **Rekomendasi:** **Opsi B (300 pull, per banner, tidak reset saat ganti target / dapat natural)**.
- **Analisis Dampak Ekonomi:**
  - Dengan ekonomi ~175–190 pull/hari (akun matang), ambang **300 pull** berarti **1 jaminan UR pilihan per ~1,6–2 hari** fokus di 1 banner (~2,5 hari untuk pemula).
  - Ini mencegah spark menjadi "UR gratis tiap hari" (yang terjadi bila ambang ≤180), sekaligus menghilangkan frustrasi RNG di banner multi-UR dan tidak merusak rasa penasaran sistem 50/50 karena pemain tetap menginginkan menang 50/50 lebih awal.

### Keputusan 4 — Hadiah Penyelesaian Set Seri
- **Opsi A (Seragam):** Setiap seri lengkap memberi **+10 Bonus Pull** satu kali. Total 25 seri = **250 Bonus Pull** lifetime.
- **Opsi B (Berjenjang Mengikuti Ukuran & Kelangkaan Seri — Rekomendasi):**
  - **Tier 1 (Seri kecil / tanpa UR, ≤ 4 kartu — mis. Death Note, Blue Lock, Bocchi, Kaiju No. 8, Re:Zero, Fairy Tail, Tokyo Revengers, Spy x Family):** **+5 Bonus Pull**
  - **Tier 2 (Seri menengah: tanpa UR ≥ 5 kartu ATAU 1 UR dengan ≤ 4 kartu — mis. Solo Leveling, Chainsaw Man, AoT, HxH, Black Clover, OPM, Mob Psycho):** **+8 Bonus Pull**
  - **Tier 3 (Seri besar: ≥ 1 UR & ≥ 5 kartu — mis. Naruto, Bleach, Dragon Ball, Demon Slayer, One Piece, MHA, FMA:B, Haikyuu!!):** **+12 Bonus Pull**
  - **Tier 4 (Seri puncak: ≥ 7 kartu atau ≥ 2 UR — mis. Frieren, Jujutsu Kaisen):** **+15 Bonus Pull**
- **Rekomendasi:** **Opsi B**.
- **Analisis Dampak Ekonomi:** Total hadiah seluruh 25 seri ≈ **~200–220 Bonus Pull lifetime** (setara ~1,2 hari pull akun matang, terdistribusi sepanjang minggu/bulan permainan). Jauh lebih adil dibanding Opsi A karena menyelesaikan *Death Note* (2 kartu, tanpa UR) tidak dihargai sama dengan *Jujutsu Kaisen* (8 kartu, 2 UR).

### Keputusan 5 — Kalender Hadiah Login 7 Hari
- **Opsi A (Berurutan Ketat, Total +25 Bonus Pull / Siklus):**
  - Hari 1: `+2`, Hari 2: `+2`, Hari 3: `+3`, Hari 4: `+3`, Hari 5: `+4`, Hari 6: `+4`, Hari 7: `+7` (Total **+25 Pull**).
  - Jika bolong 1 hari WIB, progres reset kembali ke Hari 1.
- **Opsi B (Akumulatif / Tidak Reset Bila Bolong, Puncak Hari ke-7 Kuat — Rekomendasi):**
  - Hari 1: `+2`, Hari 2: `+3`, Hari 3: `+3`, Hari 4: `+4`, Hari 5: `+5`, Hari 6: `+6`, Hari 7: **`+12`** (Total **+35 Pull / siklus 7 hari**, rata-rata +5 pull/hari).
  - Siklus bersifat **akumulatif** (maksimal 1 klaim per hari WIB; bila bolong 1 hari, progres tetap di hari terakhir dan berlanjut saat login berikutnya; setelah Hari ke-7 diklaim, hari WIB berikutnya otomatis memulai siklus baru dari Hari 1).
- **Rekomendasi:** **Opsi B**.
- **Analisis Dampak Ekonomi:** Tambahan rata-rata **+5 pull/hari** hanya sekitar **~2,8%** dari total pull harian akun matang (~180 pull/hari) dan ~4% untuk pemula (~123 pull/hari) — nol risiko inflasi. Karena Streak Harian sudah memakai aturan ketat (reset bila bolong), kalender login akumulatif melengkapinya tanpa membuat pemain kasual kecewa; hadiah `+12` di Hari ke-7 langsung memberi sensasi "10x pull gratis + sisa 2".

### Keputusan 6 — Fitur Follow Teman
- **Opsi A (Ringkas & Privat — Rekomendasi):**
  - **Siapa yang bisa diikuti:** Hanya pengguna dengan `isProfilePublic = true` (bukan diri sendiri). Jika target mengubah profil menjadi privat, ia otomatis hilang dari daftar *"Teman Diikuti"* (record follow tetap aman bila suatu saat dibuka lagi, atau bisa di-unfollow).
  - **Jumlah follower:** Ditampilkan secara ringan (angka *"X Pengikut"*) pada profil publik; daftar nama pengikut tidak perlu diekspos demi privasi.
  - **Feed aktivitas:** **Tidak ada** (menghindari kompleksitas query berat & potensi spam/privasi); cukup tab *"Teman Diikuti"* di `/leaderboard` untuk langsung mengunjungi showcase teman.
- **Opsi B (Sosial Lebih Luas):**
  - Menampilkan jumlah follower + following + feed mini *"UR terbaru dari teman yang diikuti"* (query `PullHistory` 7 hari terakhir untuk `followingId` yang `isProfilePublic = true`).
- **Rekomendasi:** **Opsi A**.
- **Alasan:** Lebih selaras dengan filosofi privasi opt-in yang ketat di proyek ini, hemat query DB (tanpa join `UserFollow × PullHistory` yang berat saat pengguna bertambah), dan tetap memenuhi inti fitur di brief (mengikuti profil publik + melihat koleksi/showcase teman).

### Keputusan 7 — Pendekatan Visual Kartu UR Beranimasi (Gambar Datar)
- **Opsi A (Multi-Layer Parallax Foil + Depth Shift + Micro-Sparkles — Rekomendasi):**
  - Memanfaatkan gambar datar tunggal dengan teknik *depth illusion* saat tilt 3D: gambar utama diperbesar halus (`scale-105`) dan digeser berlawanan arah tilt (`±6px`), sedangkan lapisan foil prismatik, garis diagonal holografik, dan 6–8 partikel bintang CSS digeser searah tilt (`±10px`) + pantulan tepi (*specular edge sweep*).
  - Aktif **hanya pada `variant="reveal"` dan `variant="preview"`**; pada `variant="grid"` (120+ kartu) tetap memakai border prismatik statis + `contain: layout style paint`.
- **Opsi B (Ken Burns Ambient Zoom + Rotating Conic Aura + Tilt):**
  - Selain tilt, gambar datar UR bergerak pelan secara otomatis (zoom 1.00 ↔ 1.05 + pan halus 8 detik) bersama conic aura berputar di belakang bingkai.
- **Rekomendasi:** **Opsi A**.
- **Alasan:** Opsi A terasa jauh lebih "taktil" seperti kartu kolektor fisik premium saat disentuh/digerakkan di HP maupun desktop, tidak memotong wajah karakter seperti *ambient pan* (Opsi B), nol beban GPU di grid 120 kartu, dan mematuhi `prefers-reduced-motion` secara bersih.

---

## 4. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi Konkret |
| :--- | :--- | :--- |
| **1. Tenggat Event Natal (< 20 Des 2026) meleset karena kurasi gambar** | Event Natal terlambat rilis. | Pilih 4 kartu (Opsi A) dari karakter dewasa/populer dengan ketersediaan art musim dingin SFW melimpah; lakukan kurasi & audit gambar di hari pertama Fase 1 sebelum kode UI. |
| **2. Kartu eksklusif event mengunci penyelesaian Set Seri pemain baru** | Pemain baru tidak pernah bisa menyelesaikan set *MHA/FMA:B/Haikyuu/Mob* atau *Natal*. | Kartu Natal masuk seri tersendiri `"Edisi Natal 2026"`; logika Set Seri di Fase 2 mengecualikan kartu `isLimited: true` yang tidak ada di banner aktif mana pun. |
| **3. Double-claim hadiah Set Seri / Kalender Login / Spark saat klik ganda** | Inflasi `bonusPulls` atau duplikasi kartu Spark. | Seluruh klaim menggunakan `prisma.$transaction` + `SELECT ... FOR UPDATE` + unique constraint DB (`P2002` ditangani ramah). |
| **4. Regresi mekanik pity 120/150 & 50/50 saat integrasi Spark (Fase 3)** | Bug pada RNG/pity inti gacha. | Isolasi Spark di Fase 3 sendiri; buat unit check fungsi murni `simulatePullBatch` + `evaluateSparkProgress`; uji skenario 1x/10x pull, 50/50 kalah/menang, dan klaim Spark dengan akun uji sementara. |
| **5. Service Worker PWA men-cache respon auth/Server Actions/halaman dinamis** | Sesi macet atau saldo pull terlihat basi. | `public/sw.js` hanya men-cache aset statis (`/icons/*`); bypass penuh untuk `POST`, `/api/*`, `/login`, dan gunakan *network-first* untuk navigasi. |
| **6. Jank/FPS drop pada katalog 120+ kartu akibat animasi UR** | Scroll mobile patah-patah. | Efek parallax/partikel UR **hanya** aktif di `variant="reveal"` & `variant="preview"`; `variant="grid"` mempertahankan `holo-card-grid` (`contain: layout style paint`). |
| **7. Kebocoran privasi pada Follow saat teman mengubah profil ke Privat** | Profil privat atau email terekspos. | Query follow wajib memfilter `isProfilePublic: true` di server dan tidak pernah memilih kolom `email`; validasi ulang di `toggleFollowUser`. |
| **8. Perubahan skema DB di Neon produksi** | Kehilangan data pemain bila salah migrasi. | Seluruh perubahan skema aditif (hanya tambah tabel/kolom opsional); wajib backup Neon sebelum tiap `prisma db push` (Fase 2, 3, 5). |

---

## 5. Langkah Verifikasi per Fase

Setiap fase wajib lulus seluruh cek berikut secara lokal **sebelum** meminta persetujuan Master untuk `git push` / deploy:

1. **Verifikasi Standar (Semua Fase 1–6):**
   - `npx tsc --noEmit`, `npm run lint`, dan `npm run build` selesai dengan **exit code 0**.
   - Smoke test HTTP 200 untuk rute utama (`/`, `/gacha`, `/inventory`, `/missions`, `/leaderboard`, `/history`, `/cards/card-frieren-ur`).
   - Cek layout responsif di viewport **360px, 390px, 768px, 1280px, 1920px** — nol horizontal overflow, console browser & error server bersih.
   - Screenshot desktop + mobile fitur baru dilampirkan untuk persetujuan Master.
   - Uji fitur ber-sesi memakai akun uji sementara (cookie bertanda tangan), lalu bersihkan seluruh baris data uji di DB dan verifikasi hitungan baris kembali normal.

2. **Verifikasi Khusus per Fase:**
   - **Fase 1:** Audit visual contact sheet setiap gambar Natal baru sebelum seed; verifikasi `ASSETS.md` lengkap; verifikasi banner Natal aktif saat `now` dalam rentang dan banner Tahun Baru muncul di strip *"Event Berikutnya"* (serta tidak bocor di filter `/history`); verifikasi `pullGacha` menolak banner yang belum mulai / sudah berakhir.
   - **Fase 2:** Backup Neon tercatat sebelum `db push`; uji klaim Kalender Login Hari 1 + coba klaim ulang hari yang sama (wajib `ALREADY_CLAIMED` / anti double-claim); uji klaim Set Seri lengkap + coba klaim ganda; verifikasi lencana Set Seri muncul di `/inventory` dan `/profile/[id]`.
   - **Fase 3:** Backup Neon tercatat sebelum `db push`; uji pilih target Spark, lakukan pull dan pastikan `sparkPoints` naik sesuai jumlah pull tanpa merusak pity 120/150 & 50/50; uji `redeemBannerSpark` saat poin cukup (dan tolak saat belum cukup); verifikasi tidak bisa double-redeem.
   - **Fase 4:** Screenshot preview kartu UR saat tilt (desktop & mobile) + verifikasi `prefers-reduced-motion: reduce` mematikan gerak; cek FPS/scroll lancar di katalog 120+ kartu; verifikasi `/manifest.webmanifest` status 200 dengan ikon valid (192 & 512), registrasi `/sw.js` tanpa error console, dan login/pull tetap bekerja normal dengan SW aktif.
   - **Fase 5:** Backup Neon tercatat sebelum `db push`; verifikasi Meter Keberuntungan di `/history` cocok dengan hitungan `PullHistory` nyata; uji follow akun publik, verifikasi tampil di tab *"Teman Diikuti"* di `/leaderboard`, lalu ubah target menjadi `isProfilePublic = false` dan verifikasi target langsung hilang dari daftar & tombol follow diblokir (serta tidak ada `email` di payload HTML/RSC).
   - **Fase 6:** Jalankan `node scripts/promote-draft.ts --draft <file-draf-uji>` dalam mode `--dry-run`: pastikan menolak draf dengan checklist belum lengkap atau file gambar hilang, dan meloloskan draf uji lengkap tanpa mengubah file produksi saat dry-run.

---

### Ringkasan Pilihan untuk Persetujuan Master

Sebelum eksekusi Fase 1 dimulai, mohon konfirmasi pilihan Master untuk 7 keputusan di atas (default rekomendasi saya):
1. **Urutan Fase:** **Opsi A** (6 fase, Event Natal duluan tanpa migrasi DB).
2. **Event Natal & Event Lama:** **Opsi A** (4 kartu seri `"Edisi Natal 2026"`, 19 Des–5 Jan WIB, event lama masuk arsip & dikecualikan dari syarat Set Seri).
3. **Spark:** **Opsi B** (300 pull per banner, independen dari pity & 50/50, ganti target tidak mereset poin).
4. **Hadiah Set Seri:** **Opsi B** (Berjenjang +5 / +8 / +12 / +15 Bonus Pull).
5. **Kalender Login 7 Hari:** **Opsi B** (Akumulatif tidak reset bila bolong; +2, +3, +3, +4, +5, +6, +12 = +35 Pull/siklus).
6. **Follow Teman:** **Opsi A** (Hanya profil publik, tampilkan jumlah pengikut, tanpa feed aktivitas, tab *"Teman Diikuti"* di Leaderboard).
7. **UR Beranimasi:** **Opsi A** (Multi-layer parallax foil + depth shift + micro-sparkles hanya di `reveal`/`preview`).

Silakan simpan rencana ini sebagai `PLAN-v6.md` dan beri tahu jika ada opsi yang ingin Master ubah sebelum kita mengeksekusi Fase 1.
