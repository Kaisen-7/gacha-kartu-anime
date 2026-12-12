# Rencana Implementasi v5 — Pencarian Kartu, Unduh Gambar Pull, Tautan Publik Pull, Wiki Karakter, Animasi Summon per Rarity & Importer AniList

> Catatan: disusun oleh Ai Hayasaka (Software Architect / Planner) dari laporan sesi Planner 2026-12-11 13:23 WIB, lalu disimpan ke file ini oleh agen utama — sesi Planner hanya memiliki tool baca, sehingga file ini belum tertulis saat laporan dibuat. Isi rencana di bawah ini adalah teks Planner apa adanya.

Disusun oleh Ai Hayasaka (Software Architect / Planner) berdasarkan `BRIEF-v5.md` (perintah Master 2026-12-11 13:19 WIB) dan audit repositori `gacha-kartu-anime` (`next` 16.5.0, `react` 19.3.1, `@prisma/client` 6.19.3, `better-auth` 1.7.30, `tailwindcss` 4.3.3, `motion` 15.0.2, `lucide-react` 1.89.0).

Status persetujuan Master: **BELUM — menunggu keputusan Master pada bagian "Keputusan yang Dibutuhkan Master" sebelum Executor mengeksekusi.**

## Aturan Keras Executor (Eiai Nano)
- Patuhi daftar file, nama simbol/kontrak, dan batas **maksimal 1–3 file per langkah** dalam rencana ini.
- Patuhi `AGENTS.md` proyek dan `next.config.ts` (`cacheComponents: true`, `partialPrefetching: true`) serta `node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md`:
  - **DILARANG** menambah `export const dynamic`, `export const runtime`, atau `export const revalidate`.
  - Seluruh pembacaan sesi (`getServerSession`), `params`, `searchParams`, `headers`, dan query DB per-request wajib dibungkus `<Suspense>` (ikuti pola `src/app/profile/[id]/page.tsx`).
  - Sinkronkan state klien terhadap props server memakai pola `*Override` + perbandingan `base` (seperti di `InventoryGrid.tsx` dan `BannerView.tsx`) karena React `<Activity>` mempertahankan komponen klien tetap *mounted* saat berpindah rute.
- **Tanpa library eksternal baru** (tidak boleh menambah dependensi di `package.json`; F2 memakai HTML5 Canvas 2D bawaan browser, F3 memakai `node:crypto`, F6 memakai `fetch` bawaan Node.js).
- **Tanpa perubahan mekanik gacha** di `src/lib/gacha-rates.ts` dan `src/lib/daily-limit.ts` (rate UR 0,3% / SSR 1,5% / SR 8,2% / R 90%, soft pity 120, hard pity 150, 50/50, garansi 10-pull SR+, konversi duplikat, limit harian 100, streak harian, rate limit).
- **Dilarang memasukkan fitur di luar cakupan (`BRIEF-v5.md` §3):** tanpa Card Battle, tanpa trading/jual-beli, tanpa shop/top-up, tanpa reset inventaris, tanpa infinite gacha, tanpa upload gambar pengguna, tanpa shared pity antar banner, tanpa i18n, tanpa booster timer/phonograph/community packs/admin panel.
- **Backup database Neon wajib dibuat sebelum** `npx prisma db push`. Dilarang memakai `--accept-data-loss` atau `migrate reset`.
- **Aturan gambar Master berlaku penuh untuk F6:** importer hanya menghasilkan file draf kandidat lokal; tidak ada penambahan otomatis ke DB/seed/`public/cards/`. Setiap gambar baru yang kelak disetujui Master wajib lolos analisis kelayakan (SFW, berpakaian lengkap, tanpa pengecualian di bawah umur, karakter ≥ 60% tinggi frame, identitas terverifikasi, tanpa watermark besar, kualitas mengikuti rarity, JPEG valid 50 KB–1,5 MB) dan dicatat di `assets-downloads/ASSETS.md`.
- Setelah setiap langkah kode, jalankan `npx tsc --noEmit` dan `npm run lint`. Bila error berulang 3 kali di langkah yang sama, hentikan dan laporkan ke Planner.
- **Push GitHub & deploy Vercel hanya setelah Master menyetujui hasil verifikasi lokal.**

---

## Audit Kondisi Saat Ini (v4 Live + UI Polish)

1. **Inventaris & Katalog (`src/components/gacha/InventoryGrid.tsx`, `src/app/inventory/page.tsx`):**
   - Sudah memiliki mode **Koleksiku** (`owned`) dan **Katalog** (`catalog`, 120 kartu, belum dimiliki grayscale + badge `"Belum Dimiliki"`), serta filter `rarityFilter`, `seriesFilter`, dan `sortBy` dengan pola `*Override` untuk `<Activity>`. Belum memiliki input pencarian teks.
   - Halaman beranda (`src/app/page.tsx`) hanya menampilkan 7 banner aktif (bukan katalog 120 kartu). **Penilaian Planner:** pencarian di beranda tidak diperlukan karena akan menambah payload/query katalog di landing page; F1 difokuskan penuh pada `/inventory` (Koleksiku + Katalog).
2. **Animasi Summon & Ringkasan (`src/components/gacha/SummonAnimation.tsx`, `src/components/gacha/BannerView.tsx`):**
   - Fase `"aura"` memakai satu animasi orb seragam (1,35 detik) dan fase `"reveal"` memakai flip identik untuk semua rarity (`R`/`SR`/`SSR`/`UR`), belum menghormati `useReducedMotion()`, dan tombol lewati masih berlabel `"Skip"`.
   - Fase `"summary"` belum memiliki tombol **Unduh Gambar** maupun tombol **Bagikan Tautan** per batch pull.
   - Semua aset kartu disajikan dari origin lokal `/cards/*.jpg`, sehingga aman dirender ke HTML5 `<canvas>` tanpa masalah CORS *tainted canvas*.
3. **Skema DB & Riwayat Pull (`prisma/schema.prisma`, `src/actions/gacha.ts`):**
   - `PullHistory` saat ini menyimpan 1 baris per kartu tanpa penanda kelompok batch (`batchId`), dan belum ada tabel `SharedPull` untuk tautan bagikan bertoken acak.
   - Menambahkan `batchId String?` di `PullHistory` + model `SharedPull` memungkinkan validasi anti-spoofing di server (pemilik hanya bisa membagikan batch pull nyata miliknya sendiri dari DB).
4. **Deskripsi Kartu (`prisma/seed.ts`):**
   - **Temuan penting:** Seluruh 120 kartu di `prisma/seed.ts` **sudah memiliki `description` Bahasa Indonesia yang ringkas dan rapi**. Belum ada halaman detail `/cards/[id]`, dan `CardPreviewData` di `src/components/gacha/CardPreviewModal.tsx` belum membawa `id` kartu.
5. **Roster Saat Ini (`assets-downloads/ASSETS.md`, `prisma/seed.ts`):**
   - Total **120 kartu** dari **25 seri**: *Frieren: Beyond Journey's End, Jujutsu Kaisen, Attack on Titan, Demon Slayer, One Piece, Solo Leveling, Chainsaw Man, Spy x Family, Naruto, Bleach, One Punch Man, Death Note, Hunter x Hunter, Black Clover, Re:Zero, Dragon Ball, Fairy Tail, Tokyo Revengers, My Hero Academia, Fullmetal Alchemist: Brotherhood, Haikyuu!!, Mob Psycho 100, Blue Lock, Kaiju No. 8, Bocchi the Rock!*.

---

## Keputusan yang Dibutuhkan Master (Merujuk `BRIEF-v5.md` §5)

Mohon Master memilih/menyetujui 4 poin berikut sebelum Executor memulai eksekusi:

1. **F3 — Pencabutan (Revoke) Tautan Publik Hasil Pull (`/pull/[token]`):**
   - **Opsi A (Rekomendasi Planner):** **Bisa dicabut oleh pemilik** (`SharedPull.isRevoked` boolean). Pemilik mendapat tombol **"Cabut Tautan"** langsung pada panel feedback bagikan di ringkasan summon dan di halaman `/pull/[token]` (khusus saat dibuka oleh pemilik yang login). Lebih konsisten dengan prinsip privasi opt-in seperti Profil Publik.
   - **Opsi B:** **Berlaku selamanya** (sekali dibuat tidak bisa dicabut, hanya read-only).
   - *Pilihan Master: Opsi A (bisa dicabut) atau Opsi B (berlaku selamanya)?*

2. **F4 — Sumber Deskripsi Karakter di `/cards/[id]`:**
   - **Opsi A (Rekomendasi Planner):** **Gunakan deskripsi singkat Bahasa Indonesia yang sudah ada di `prisma/seed.ts` / database** (120/120 kartu sudah terisi lengkap → biaya konten = 0 kerja tambahan, bahasa 100% konsisten dengan UI), diperkaya metadata DB (seri, rarity, status terbatas/permanen, daftar banner aktif + penanda Rate Up, statistik kepemilikan aman-privasi, serta kartu lain dari seri yang sama).
   - **Opsi B:** **Deskripsi AniList (Bahasa Inggris, panjang)** — membutuhkan skrip mapping 120 karakter ke ID AniList, pembersihan tag spoiler/HTML, dan memunculkan teks Inggris panjang di antarmuka Bahasa Indonesia.
   - *Pilihan Master: Opsi A (Bahasa Indonesia dari seed eksisting) atau Opsi B (AniList Bahasa Inggris)?*

3. **F6 — Seri Pertama yang Diuji/Diimpor Draf Kandidatnya dari AniList:**
   - Berikut **3 usulan seri populer yang BELUM ada** di 25 seri saat ini:
     1. **Kaguya-sama: Love Is War** (komedi romantis ikonik; kandidat: Kaguya Shinomiya, Miyuki Shirogane, Chika Fujiwara, Yu Ishigami, Ai Hayasaka)
     2. **Vinland Saga** (seinen aksi/drama; kandidat: Thorfinn, Askeladd, Canute, Thorkell)
     3. **Steins;Gate** (sci-fi klasik; kandidat: Rintaro Okabe, Kurisu Makise, Mayuri Shiina, Itaru Hashida)
   - *Master pilih salah satu dari 3 usulan di atas, atau sebutkan judul seri anime lain yang Master inginkan untuk uji coba pertama skrip F6?*

4. **Urutan Prioritas Eksekusi:**
   - **Rekomendasi Planner (sesuai `BRIEF-v5.md` §5):** **F1 → F5 → F2 → F3 → F4 → F6** (mulai dari perubahan client-only berisiko rendah & berdampak visual cepat, lalu penambahan skema DB untuk F3, halaman wiki F4, dan ditutup skrip CLI manual F6 + dokumentasi & gate verifikasi).
   - *Apakah Master menyetujui urutan ini?*

---

## Ringkasan File Terdampak

- **Buat Baru:**
  - `src/lib/pull-image.ts` (F2 — renderer Canvas 2D PNG hasil pull)
  - `src/actions/shared-pull.ts` (F3 — Server Action `createSharedPullLink` & `revokeSharedPullLink`)
  - `src/app/pull/[token]/page.tsx` & `src/components/gacha/SharedPullView.tsx` (F3)
  - `src/app/cards/[id]/page.tsx` & `src/components/gacha/CardDetailView.tsx` (F4)
  - `scripts/import-anilist.ts` & `scripts/drafts/README.md` (F6)
- **Modifikasi:**
  - `prisma/schema.prisma` (F3 — tambah `PullHistory.batchId` & model `SharedPull`)
  - `src/actions/gacha.ts` (F3 — simpan `batchId` pada `PullHistory` & kembalikan `pullBatchId`, `pulledAtIso`)
  - `src/components/gacha/InventoryGrid.tsx` (F1 pencarian + F4 tautan detail)
  - `src/components/gacha/SummonAnimation.tsx` (F5 animasi per rarity & tombol Lewati + F2 tombol Unduh Gambar + F3 tombol Bagikan Tautan + F4 tautan detail)
  - `src/components/gacha/BannerView.tsx` (teruskan `bannerTitle`, `pullBatchId`, `pulledAtIso` ke `SummonAnimation` + `id` pada preview)
  - `src/components/gacha/CardPreviewModal.tsx` (F4 — prop opsional `id` + tombol "Detail Karakter")
  - `src/app/privacy/page.tsx`, `README.md` (dokumentasi fitur v5 & visibilitas tautan pull)
- **Beku (Tidak Diubah):**
  - `src/lib/gacha-rates.ts`, `src/lib/daily-limit.ts`, `src/lib/rate-limit.ts`, `src/lib/banner-schedule.ts`, `src/lib/auth.ts`, `src/lib/prisma.ts`, `src/lib/missions.ts`, `src/lib/leaderboard.ts`, `src/lib/sound.ts`, `prisma/seed.ts`, `public/cards/*`.

---

## Langkah Eksekusi Berurutan (Atomik, 1–3 File per Langkah)

### Langkah 1 (F1) — Pencarian Kartu di Inventaris & Mode Katalog
- **File target (1):** `src/components/gacha/InventoryGrid.tsx`.
- **Spesifikasi:**
  - Tambah state pencarian mengikuti pola `<Activity>` yang sudah ada: `searchOverride` (`{ base: items, value: string }`) + helper `setSearchQuery(next: string)`.
  - Tambah input pencarian (`type="search"`, `aria-label="Cari kartu berdasarkan nama karakter atau seri"`, placeholder `"Cari karakter atau seri..."`, ikon `Search`, tombol bersihkan `X` saat tidak kosong, tinggi minimal `40px`) pada panel filter & sortir di atas grid kartu.
  - Terapkan penyaringan *case-insensitive* substring atas `name` dan `series` pada `filteredItems` (mode Koleksiku) dan `filteredCatalog` (mode Katalog). Input kosong = tampilkan semua sesuai filter rarity/seri aktif.
  - Pertahankan perilaku mode Katalog: kartu belum dimiliki tetap grayscale (`opacity-50`) dengan badge `"Belum Dimiliki"`. Perbarui pesan kosong saat hasil pencarian nihil (`"Tidak ada kartu yang cocok dengan pencarian atau filter yang dipilih."`).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji Playwright desktop (`1280×800`) dan mobile (`390×844`) di `/inventory`: ketik sebagian nama karakter (mis. `"goj"`) dan sebagian nama seri (mis. `"frieren"`) pada mode Koleksiku maupun Katalog → jumlah kartu tersaring akurat, mode Katalog tetap mempertahankan grayscale/badge, hapus input → seluruh kartu tampil kembali, tanpa overflow horizontal.

### Langkah 2 (F5) — Animasi Summon Bertingkat per Rarity, Reduced Motion & Tombol Lewati
- **File target (1):** `src/components/gacha/SummonAnimation.tsx`.
- **Spesifikasi:**
  - Gunakan `useReducedMotion()` dari `motion/react` untuk mematikan animasi agresif (rotasi/partikel/getaran) dan menggantinya dengan transisi *fade* singkat saat preferensi sistem aktif.
  - Ganti label tombol `"Skip"` menjadi **"Lewati"** (`data-testid="summon-skip-btn"`, ukuran sentuh ≥ `44×44 px`), selalu tampil selama fase `"aura"` dan `"reveal"`, dan langsung melompat ke fase `"summary"` tanpa mengubah hasil pull.
  - Pertahankan urutan reveal terendah → tertinggi (`R → SR → SSR → UR`).
  - Bedakan visual fase `"aura"` (berdasarkan `highestRarity`) dan fase `"reveal"` (berdasarkan `currentCard.rarity`) secara bertingkat:
    - **R:** kilau biru tenang + flip halus cepat (`~0.4s`).
    - **SR:** aura ungu + 1 cincin *pulse* + scale pop sedang.
    - **SSR:** aura emas + kilatan cahaya menyilang (*sweep*) + cincin ganda emas + burst partikel bintang ringan (6–8 titik CSS/Motion).
    - **UR:** aura prismatik layar penuh + 2 cincin orbital berlawanan arah + kilatan cahaya prismatik + burst partikel meriah (10–12 titik) + penekanan banner `"ULTRA RARE SUMMON!!"`.
  - Pastikan tidak ada *layout shift* atau scrollbar liar di viewport `390×844` saat efek aura/partikel aktif (`overflow-hidden` pada layer efek).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji Playwright desktop (`1280×800`) dan mobile (`390×844`): lakukan pull di `/gacha`, verifikasi tombol `"Lewati"` terlihat di fase aura & reveal lalu klik → langsung masuk ringkasan; verifikasi uji dengan `reducedMotion: "reduce"` tetap halus tanpa error konsol; verifikasi urutan kartu saat reveal tetap `R → SR → SSR → UR`.

### Langkah 3 (F2) — Generator Gambar Hasil Pull via HTML5 Canvas API
- **File target (1):** `src/lib/pull-image.ts` (baru).
- **Spesifikasi:**
  - Buat modul client-side murni (tanpa library eksternal) yang mengekspor:
    - Tipe `PullImageCardInput` (`name`, `series`, `rarity`, `imageUrl`, `isNew`, `isRateUp`) dan `GeneratePullImageOptions` (`cards: PullImageCardInput[]`, `bannerTitle?: string`, `pulledAtIso?: string`).
    - Fungsi `formatWibDateTimeLabel(iso?: string): string` (format tanggal & jam `Asia/Jakarta` + akhiran `"WIB"`).
    - Fungsi `renderPullSummaryToBlob(options: GeneratePullImageOptions): Promise<Blob>` menggunakan `HTMLCanvasElement` (`getContext("2d")`):
      - Layout adaptif: **1 kartu** → portrait `720×1080`; **2–10 kartu** → grid `5×2` landscape `1600×1060` (dengan rasio kartu 2:3 proporsional, *center-top crop* agar wajah karakter tidak terpotong).
      - Elemen wajib pada kanvas: latar gelap elegan (`#020617` gradien), header branding **"AnimeCard Gacha"** + judul banner (dipotong rapi bila panjang) + tanggal & waktu pull **WIB**, bingkai warna sesuai rarity (`R` biru, `SR` ungu, `SSR` emas, `UR` prismatik), badge rarity + badge `BARU` (bila baru), nama karakter & seri terbaca jelas di bagian bawah tiap kartu, serta footer ringkas.
      - **Privasi:** DILARANG memuat email, ID akun, atau data sensitif apa pun.
      - Tangani kegagalan muat gambar individual dengan kotak fallback elegan agar ekspor tidak gagal.
    - Fungsi `downloadPullSummaryImage(options: GeneratePullImageOptions): Promise<boolean>` yang memicu unduhan `animecard-gacha-pull-<YYYYMMDD-HHmm>.png` dan membersihkan `URL.revokeObjectURL`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Unit check pure helper `formatWibDateTimeLabel` (output mengandung zona `WIB` dan akurat untuk UTC+7).

### Langkah 4 (F2) — Integrasi Tombol "Unduh Gambar" di Ringkasan Summon
- **File target (2):** `src/components/gacha/SummonAnimation.tsx`, `src/components/gacha/BannerView.tsx`.
- **Spesifikasi:**
  - Perluas props `SummonAnimationProps` dengan `bannerTitle?: string` dan `pulledAtIso?: string`.
  - Di `BannerView.tsx`, simpan `bannerTitle: activeBanner.title` dan `pulledAtIso: new Date().toISOString()` pada state `summonResult` lalu teruskan ke `<SummonAnimation>`.
  - Di fase `"summary"` pada `SummonAnimation.tsx`, tambahkan tombol **"Unduh Gambar"** (`data-testid="download-pull-image-btn"`, ikon `Download`, tinggi minimal `44px`) dengan status *loading* (`"Menyiapkan..."`) dan feedback sukses/gagal singkat + suara `soundManager.playClick()` / `playError()`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji Playwright desktop (`1280×800`) dan mobile (`390×844`): lakukan 1x pull dan 10x pull → masuk ringkasan → klik `"Unduh Gambar"` → event `download` browser terpicu, file PNG non-kosong (> 20 KB), dimensi valid (`720×1080` untuk 1x, `1600×1060` untuk 10x), dan visual diperiksa agar teks terbaca jelas tanpa email.

### Langkah 5 (F3) — Backup Neon & Pembaruan Skema Prisma untuk Tautan Pull Publik
- **File target (1):** `prisma/schema.prisma` (+ file backup non-repo `workspace/exports/gacha-neon-backup-pre-v5.json`).
- **Spesifikasi:**
  - Ekspor seluruh tabel produksi dari Neon (`User`, `Card`, `Banner`, `BannerCard`, `UserCard`, `PityTracker`, `PullHistory`, `UserDailyMissionClaim`, `UserAchievementClaim`) ke `workspace/exports/gacha-neon-backup-pre-v5.json` dan catat jumlah baris setiap tabel.
  - Tambah kolom opsional pada model `PullHistory`: `batchId String?` + index `@@index([userId, batchId])` (100% aditif, baris lama tetap valid dengan `null`).
  - Tambah model `SharedPull`:
    - `id String @id @default(cuid())`
    - `token String @unique`
    - `userId String` (relasi `User`, `onDelete: Cascade`)
    - `bannerId String` (relasi `Banner`, `onDelete: Cascade`)
    - `batchId String`
    - `cardIds String[]`
    - `isRevoked Boolean @default(false)`
    - `pulledAt DateTime @default(now())`
    - `createdAt DateTime @default(now())`
    - `@@unique([userId, batchId])`, `@@index([userId, createdAt])`
    - Tambah relasi `sharedPulls SharedPull[]` di `User` dan `Banner`.
  - Jalankan `set -a; . ./.env.local; set +a && npx prisma db push && npx prisma generate` (**tanpa** `--accept-data-loss`).
- **Kriteria validasi:**
  - `npx prisma db push` dan `npx prisma generate` exit 0.
  - Hitungan baris seluruh tabel eksisting di Neon identik sebelum dan sesudah `db push`.
  - `npx tsc --noEmit` lolos.

### Langkah 6 (F3) — Simpan `batchId` pada Pull & Server Action Tautan Bagikan
- **File target (2):** `src/actions/gacha.ts`, `src/actions/shared-pull.ts` (baru).
- **Spesifikasi:**
  - `src/actions/gacha.ts`:
    - Generate `pullBatchId = randomUUID()` (dari `node:crypto`) saat transaksi `pullGacha` berhasil, sertakan `batchId: pullBatchId` pada `tx.pullHistory.createMany`, dan tambahkan field `pullBatchId: string` serta `pulledAtIso: string` pada varian `ok: true` di `PullGachaResult`. **Mekanik RNG, pity, limit, duplikat, streak, dan rate limit tidak diubah.**
  - `src/actions/shared-pull.ts`:
    - Ekspor Server Action `createSharedPullLink(batchId: string)`:
      - Validasi sesi (`getServerSession()`).
      - Cek apakah `SharedPull` untuk `(userId, batchId)` sudah ada dan belum dicabut (jika sudah ada, kembalikan token yang sama agar idempoten; jika sebelumnya dicabut dan Keputusan #1 = Opsi A, buat token baru yang sulit ditebak atau aktifkan ulang dengan token baru `randomBytes(18).toString("base64url")`).
      - Verifikasi kepemilikan batch di DB via `prisma.pullHistory.findMany({ where: { userId, batchId }, orderBy: { createdAt: "asc" } })` — tolak bila kosong (anti-spoofing 100%).
      - Simpan baris `SharedPull` dan kembalikan `{ ok: true, token, path: "/pull/" + token }`.
    - Jika Keputusan #1 = Opsi A (bisa dicabut), ekspor Server Action `revokeSharedPullLink(token: string)`: validasi sesi & kepemilikan `userId`, set `isRevoked: true`, dan panggil `revalidatePath("/pull/" + token)`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji terisolasi: token berformat base64url acak 24 karakter (tidak berurutan); memanggil `createSharedPullLink` dengan `batchId` palsu atau milik user lain ditolak (`ok: false`).

### Langkah 7 (F3) — Halaman Publik Read-Only `/pull/[token]`
- **File target (2):** `src/app/pull/[token]/page.tsx` (baru), `src/components/gacha/SharedPullView.tsx` (baru).
- **Spesifikasi:**
  - `src/app/pull/[token]/page.tsx`:
    - Patuhi `cacheComponents: true`: bungkus `SharedPullContent` di dalam `<Suspense>` (tanpa `export const dynamic` / `runtime`).
    - Query `prisma.sharedPull.findUnique({ where: { token } })` dengan `select` ketat (HANYA `user.id`, `user.name`, `user.image` — **DILARANG** query/kirim `email` atau koleksi lain milik user).
    - Jika tidak ditemukan atau `isRevoked === true`, tampilkan kartu status sopan `"Tautan Hasil Pull Tidak Tersedia"`.
    - Ambil detail kartu berdasarkan `sharedPull.cardIds` dan pertahankan urutan & duplikat asli dalam batch pull tersebut (hanya menampilkan pull itu, bukan seluruh koleksi).
    - Dapat dibuka tamu tanpa login; jika viewer adalah pemilik (`viewerId === sharedPull.userId`), teruskan `isOwner: true`.
  - `src/components/gacha/SharedPullView.tsx`:
    - Tampilkan header hasil pull (nama tampilan pemilik atau fallback `Kolektor #XXXX`, judul banner, waktu pull WIB, jumlah kartu), grid kartu menggunakan `HoloCard` + `CardPreviewModal` (read-only), tombol **"Salin Tautan"**, ajakan CTA `"Coba Summon di AnimeCard Gacha"` (`/gacha`), dan (bila Keputusan #1 = Opsi A & `isOwner`) tombol **"Cabut Tautan"** dengan konfirmasi ringan.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji Playwright (mode tamu tanpa login) pada desktop (`1280×800`) dan mobile (`390×844`): `/pull/<token>` menampilkan kartu batch pull + nama tampilan pemilik, HTML/RSC payload tidak memuat alamat email, token acak palsu menampilkan halaman tidak ditemukan, dan (bila Opsi A) setelah dicabut pemilik, tamu langsung melihat status tidak tersedia.

### Langkah 8 (F3) — Integrasi Tombol "Bagikan Tautan" di Ringkasan Summon
- **File target (2):** `src/components/gacha/BannerView.tsx`, `src/components/gacha/SummonAnimation.tsx`.
- **Spesifikasi:**
  - `BannerView.tsx`: simpan `pullBatchId: res.pullBatchId` dan `pulledAtIso: res.pulledAtIso` dari hasil `pullGacha`, lalu teruskan ke `<SummonAnimation>`.
  - `SummonAnimation.tsx`: di fase `"summary"` (sebelah tombol `"Unduh Gambar"`), tambahkan tombol **"Bagikan Tautan"** (`data-testid="share-pull-link-btn"`). Saat ditekan, panggil `createSharedPullLink(pullBatchId)`, salin URL penuh `${window.location.origin}/pull/${token}` ke clipboard (atau Web Share API dengan fallback salin), tampilkan kotak tautan aktif dengan tombol `"Buka"` & (jika Keputusan #1 = Opsi A) tombol `"Cabut"`.
  - Karena opt-in, tidak ada pemanggilan `createSharedPullLink` otomatis sebelum pengguna menekan tombol.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji Playwright desktop (`1280×800`) dan mobile (`390×844`): lakukan pull → cek DB bahwa tabel `SharedPull` belum bertambah sebelum tombol ditekan → klik `"Bagikan Tautan"` → baris `SharedPull` dibuat, tautan tampil rapi tanpa overflow, dan URL dapat dibuka di konteks browser incognito (tanpa login).

### Langkah 9 (F4) — Halaman Wiki / Detail Karakter `/cards/[id]`
- **File target (2):** `src/app/cards/[id]/page.tsx` (baru), `src/components/gacha/CardDetailView.tsx` (baru).
- **Spesifikasi:**
  - `src/app/cards/[id]/page.tsx`:
    - Bungkus `CardDetailContent` dalam `<Suspense>` (patuh `cacheComponents: true`).
    - Dapat dibuka tamu tanpa login untuk kartu apa pun.
    - Query DB paralel:
      1. Detail `Card` (gambar, nama, seri, rarity, `description`, `isLimited`) + relasi banner aktif (`buildActiveBannerWhere(now)`) beserta status `isRateUp`.
      2. Statistik aman-privasi: `ownerCount = prisma.userCard.count({ where: { cardId: id } })` dan `totalUsers = prisma.user.count()` (untuk menampilkan jumlah kolektor & persentase kepemilikan, **tanpa nama/email siapa pun**).
      3. Kartu lain dari seri yang sama (`where: { series: card.series, id: { not: card.id } }`, maks 8 kartu) untuk navigasi antar-halaman wiki.
      4. Jika user sedang login: status kepemilikan sendiri (`quantity` & `obtainedAt`) dari `prisma.userCard.findUnique`.
  - `src/components/gacha/CardDetailView.tsx`:
    - Tampilkan kartu besar interaktif menggunakan `HoloCard` (`variant="preview"`, 3D tilt + flip), panel informasi karakter (nama, seri, rarity, badge Limited/Rate Up, deskripsi Bahasa Indonesia), kartu **Status Kepemilikan** (`Dimiliki xN` / `Belum Dimiliki` untuk user login, atau ajakan masuk untuk tamu), kartu **Statistik Kolektor** (jumlah pemilik), daftar banner aktif tempat kartu dapat diperoleh (tautan ke `/gacha`), serta grid kartu lain dari seri yang sama (`/cards/<otherId>`).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji Playwright desktop (`1280×800`) dan mobile (`390×844`): buka `/cards/card-frieren-ur` sebagai tamu (tanpa login) dan sebagai user login → gambar, deskripsi, status kepemilikan, dan jumlah pemilik tampil akurat tanpa bocor nama/email pemain lain; ID kartu tidak valid menampilkan status tidak ditemukan yang sopan.

### Langkah 10 (F4) — Tautan ke `/cards/[id]` dari Modal Preview, Inventaris/Katalog & Hasil Pull
- **File target (3):** `src/components/gacha/CardPreviewModal.tsx`, `src/components/gacha/InventoryGrid.tsx`, `src/components/gacha/SummonAnimation.tsx`.
- **Spesifikasi:**
  - `CardPreviewModal.tsx`: tambah prop opsional `id?: string` pada `CardPreviewData`. Bila `card.id` tersedia, tampilkan tombol tautan **"Detail Karakter"** (`href={"/cards/" + card.id}`, ikon `BookOpen`/`ExternalLink`, min-height `44px`) di deretan aksi modal.
  - `InventoryGrid.tsx`: teruskan `id: card.id` (mode Katalog) dan `id: item.cardId` (mode Koleksiku) saat memanggil `setPreviewCard(...)`, serta sediakan tautan ringkas ikon/label **"Detail"** menuju `/cards/<id>` pada tiap item grid agar mudah diakses langsung.
  - `SummonAnimation.tsx`: teruskan `id: card.id` pada `toPreviewData(card)` di ringkasan hasil pull, serta tambah tautan **"Detail"** (`/cards/${currentCard.id}`) pada fase reveal/ringkasan.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji Playwright desktop (`1280×800`) dan mobile (`390×844`): klik kartu di `/inventory` (mode Koleksiku & Katalog) dan di ringkasan summon → klik `"Detail Karakter"` → navigasi mulus ke `/cards/<id>` tanpa error dan tanpa overflow.

### Langkah 11 (F6) — Skrip Importer Manual AniList untuk Draf Kandidat Roster
- **File target (2):** `scripts/import-anilist.ts` (baru), `scripts/drafts/README.md` (baru).
- **Spesifikasi:**
  - `scripts/import-anilist.ts`:
    - Skrip CLI standalone dijalankan manual via `node scripts/import-anilist.ts --series "<Judul Anime>" [--limit 8]` (memakai `fetch` dan `node:fs`/`node:path` bawaan Node.js, **tanpa library eksternal**).
    - Menjalankan query GraphQL ke `https://graphql.anilist.co` untuk mencari anime (`type: ANIME`) dan mengambil daftar karakter terpopuler (`sort: [ROLE, FAVOURITES_DESC]`, mengambil `id`, `name.full`, `image.large`, `siteUrl`, `favourites`, `role`).
    - **Hormati rate limit AniList:** baca header `x-ratelimit-remaining` & `retry-after`, beri jeda minimal `1000 ms` antar-request bila paginasi diperlukan, dan berhenti dengan pesan ramah bila terkena HTTP 429.
    - Deteksi duplikasi terhadap seri/nama yang sudah ada di `prisma/seed.ts` (baca sebagai teks/data referensi lokal) dan tandai kandidat yang sudah ada.
    - Menulis **HANYA** ke `scripts/drafts/anilist-<slug>.json` dan `scripts/drafts/anilist-<slug>.md` (tabel kandidat berisi usulan `id`, `name`, `series`, usulan rarity awal, URL gambar kandidat AniList, URL halaman sumber AniList, catatan hak cipta, dan kolom checklist audit gambar Master).
    - **DILARANG keras** menulis ke DB produksi, mengubah `prisma/seed.ts`, atau mengunduh gambar ke `public/cards/`.
  - `scripts/drafts/README.md`: dokumentasikan cara menjalankan importer, aturan keras kurasi gambar Master (kelayakan SFW, pakaian lengkap, tanpa pengecualian di bawah umur, karakter ≥ 60% frame, tanpa watermark besar, kualitas mengikuti rarity, JPEG 50 KB–1,5 MB), serta alur persetujuan Master dan pencatatan ke `assets-downloads/ASSETS.md` sebelum kandidat boleh dipromosikan ke seed produksi.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).
  - Uji CLI nyata dari lokal dengan seri pilihan Master (Keputusan #3): `node scripts/import-anilist.ts --series "<Seri Pilihan>" --limit 6` → exit 0, menghasilkan `scripts/drafts/anilist-<slug>.json` & `.md` berisi nama, seri, dan URL gambar kandidat valid; verifikasi `git status` memastikan `prisma/seed.ts`, DB Neon, dan `public/cards/` tidak berubah.

### Langkah 12 — Pembaruan Kebijakan Privasi & Dokumentasi v5
- **File target (2):** `src/app/privacy/page.tsx`, `README.md`.
- **Spesifikasi:**
  - `src/app/privacy/page.tsx`: tambahkan penjelasan fitur **Tautan Publik Hasil Pull (`/pull/[token]`)** yang bersifat *opt-in* per pull, hanya menampilkan kartu hasil pull tersebut dan nama tampilan (tanpa email/data akun lain), serta dapat dicabut pemilik (bila Keputusan #1 = Opsi A). Perbarui tanggal pembaruan.
  - `README.md`: perbarui judul dan ringkasan fitur ke v5 (F1 pencarian inventaris/katalog, F2 unduh gambar hasil pull via Canvas API, F3 tautan publik hasil pull opt-in, F4 halaman wiki detail karakter `/cards/[id]`, F5 animasi summon per rarity + tombol Lewati & reduced-motion, F6 skrip CLI draf kandidat AniList).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` (exit 0).

### Langkah 13 — Verifikasi Akhir Lokal (Gate Sebelum Push & Deploy)
- **File target (0):** hanya verifikasi dan laporan bukti ke Master.
- **Spesifikasi:**
  1. `npx tsc --noEmit` (exit 0).
  2. `npm run lint` (exit 0).
  3. `npm run build` (exit 0; pastikan seluruh rute baru `/pull/[token]` dan `/cards/[id]` lulus kompilasi `cacheComponents: true` tanpa warning route segment config).
  4. Smoke test lokal (`npm run start` + `curl`): HTTP 200 untuk `/`, `/gacha`, `/cards/card-frieren-ur`, `/privacy`, serta status sopan untuk `/pull/token-tidak-valid`.
  5. Verifikasi integritas DB Neon: jumlah baris `Card` (120), `Banner` (7), `User`, `UserCard`, `PityTracker`, dan `PullHistory` lama tetap utuh; `SharedPull` hanya terisi dari uji opt-in.
  6. Uji Playwright/Chromium **desktop (`1280×800`)** dan **mobile (`390×844`)** menyeluruh:
     - **F1:** pencarian nama karakter & seri di `/inventory` (Koleksiku + Katalog), tanpa overflow.
     - **F5:** animasi summon per rarity, tombol `"Lewati"` selalu terlihat & berfungsi, mode `prefers-reduced-motion` aman.
     - **F2:** tombol `"Unduh Gambar"` menghasilkan PNG valid dengan branding `"AnimeCard Gacha"` + waktu WIB tanpa email.
     - **F3:** tombol `"Bagikan Tautan"` membuat token acak, `/pull/<token>` bisa dibuka tamu tanpa login dan bebas email, serta fitur cabut tautan (bila Opsi A) bekerja.
     - **F4:** `/cards/[id]` terbuka untuk tamu & user login, statistik pemilik bebas PII, tautan dari inventaris/katalog/hasil pull berfungsi.
     - **F6:** hasil draf kandidat AniList di `scripts/drafts/` terverifikasi tanpa menyentuh DB/`public/cards/`.
     - Nol console error, nol hydration mismatch, nol horizontal overflow di `1280×800` dan `390×844`.
  7. **BERHENTI dan laporkan seluruh bukti ke Master** — push GitHub dan deploy Vercel hanya dilakukan setelah Master menyetujui hasil verifikasi lokal.

---

## Di Luar Cakupan v5 (Dilarang Masuk ke Eksekusi)
- Card Battle, trading/jual-beli kartu, shop/top-up, reset inventaris, infinite gacha, upload gambar pengguna, shared pity antar banner, i18n/multi-bahasa, booster timer, phonograph, community packs, admin panel gacha.
- Perubahan mekanik gacha (rate, pity, limit harian, konversi duplikat, streak, 50/50).
- Penambahan library eksternal baru di `package.json`.
