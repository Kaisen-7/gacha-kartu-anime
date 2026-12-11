# Rencana Implementasi v4 — Event Banner, BGM, Reset Countdown, Misi & Achievement, Leaderboard, Showcase, Ekspansi 120 Kartu & Rate Limit

> Catatan: disusun oleh Ai Hayasaka (Software Architect / Planner) dari laporan sesi Planner 2026-12-11 08:59 WIB, lalu disimpan ke file ini oleh agen utama — sesi Planner hanya memiliki tool baca, sehingga file ini belum tertulis saat laporan dibuat. Isi rencana di bawah ini adalah teks Planner apa adanya.

Disusun oleh Ai Hayasaka (Software Architect / Planner), berdasarkan BRIEF-v4.md (perintah Master 2026-12-11 08:56 WIB) dan audit repositori `gacha-kartu-anime` (`next` 16.5.0, `react` 19.3.1, `@prisma/client` 6.19.3, `better-auth` 1.7.30, `tailwindcss` 4.3.3, `motion` 15.0.2, `lucide-react` 1.89.0).

Status persetujuan Master: **BELUM — menunggu keputusan Master pada bagian "Keputusan yang Dibutuhkan Master" sebelum Executor mengeksekusi.**

## Aturan Keras Executor (Eiai Nano)
- Patuhi daftar file, nama fungsi/simbol, kontrak input/output, dan batas **maksimal 1–3 file per langkah** dalam rencana ini.
- Patuhi `next.config.ts` (`cacheComponents: true`, `partialPrefetching: true`) dan `node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md`: **JANGAN** menambah `export const dynamic`, `export const runtime`, atau `export const revalidate`. Seluruh pembacaan sesi (`getServerSession`) dan query DB per-request wajib berada di dalam `<Suspense>`. Sinkronkan state klien dengan props server terbaru memakai pola `*Override` + perbandingan `base` (seperti di `src/components/gacha/BannerView.tsx` dan `src/components/gacha/InventoryGrid.tsx`) karena React `<Activity>` menahan komponen klien tetap *mounted*.
- **Tanpa library eksternal baru** (khususnya audio & rate limit; pakai Web Audio API dan `fetch` REST/DB).
- **Tanpa fitur trading antar pemain** dalam bentuk apa pun (ditolak Master).
- Mekanik inti di `src/lib/gacha-rates.ts` (rate UR 0,3% / SSR 1,5% / SR 8,2% / R 90%, soft pity 120, hard pity 150, 50/50, garansi 10-pull SR+, konversi duplikat R+20/SR+100/SSR+500/UR+1500, limit harian 100, streak +2 s/d +10) **tidak diubah**.
- Backup database Neon **wajib dibuat sebelum** `npx prisma db push` maupun `npx prisma db seed`. Seed bersifat **aditif murni** (tanpa reset user, koleksi, pity, atau riwayat).
- Setelah setiap langkah kode, wajib jalankan `npx tsc --noEmit` dan `npm run lint`. Jika error berulang 3 kali di langkah yang sama, hentikan eksekusi dan laporkan ke Planner.
- **Push GitHub & deploy Vercel hanya boleh dilakukan setelah Master menyetujui hasil verifikasi lokal.**

---

## Audit Kondisi Saat Ini (v3 Live)

1. **Skema & Seed (`prisma/schema.prisma`, `prisma/seed.ts`):**
   - `Banner` **sudah memiliki** `isActive`, `startDate`, dan `endDate` (`DateTime?`), tetapi seluruh query saat ini (`src/app/page.tsx`, `src/app/gacha/page.tsx`, `src/app/history/page.tsx`, `src/actions/gacha.ts`) hanya memfilter `isActive: true` tanpa mengecek rentang `startDate`/`endDate`.
   - `seed.ts` saat ini mengisi **84 kartu** (12 UR, 20 SSR, 27 SR, 25 R) dari **18 seri** ke **5 banner** (`5 × 84 = 420` `BannerCard`). Semua kartu masuk ke semua banner tanpa pemisahan kartu eksklusif event.
   - Belum ada tabel klaim misi/achievement maupun kolom privasi/showcase di `User`.
2. **Audio (`src/lib/sound.ts`, `src/components/ui/Navbar.tsx`):**
   - `SoundManager` sudah ada dengan `AudioContext`, `localStorage` (`gacha-sound-muted`), `subscribe`, `isMuted()`, `toggleMuted()`, dan terhubung ke tombol mute tunggal `[data-testid="sound-mute-toggle"]` di `Navbar`. Belum ada modul BGM.
3. **Reset Harian (`src/lib/daily-limit.ts`):**
   - Sudah memiliki `getWibDateKey` dan `computeDailyLimitState` berbasis `Asia/Jakarta` (UTC+7), tetapi belum memiliki fungsi hitung mundur ke 00:00 WIB dan komponen pengingat kuota hampir hangus.
4. **Keamanan Endpoint Pull (`src/actions/gacha.ts`):**
   - Sudah memakai `SELECT ... FOR UPDATE` pada `User`, tetapi belum memiliki rate limit per-user / per-IP sebelum transaksi DB dijalankan.
5. **Hardcode Angka v3/v2:**
   - Fallback DB-offline di `src/app/page.tsx` dan `src/app/inventory/page.tsx` masih memakai nilai awal `40`; teks statis di `README.md` masih menulis `84 Karakter HD (18 Seri) & 5 Banner Aktif`.
6. **Aset Gambar (`assets-downloads/ASSETS.md`):**
   - Saat ini tercatat 89 file di `public/cards/` (84 kartu + 5 banner).

---

## Keputusan yang Dibutuhkan Master (Merujuk BRIEF-v4.md §5)

Mohon Master memilih/menyetujui 6 poin berikut sebelum eksekusi dimulai:

1. **Urutan Pengerjaan 8 Fitur:**
   - **Rekomendasi Planner:**
     1. Backup Neon + Pembaruan Skema Prisma (sekali jalan agar tipe TypeScript stabil)
     2. Rate limit endpoint pull (keamanan dasar sebelum fitur baru)
     3. Pengingat reset harian WIB
     4. Banner event terbatas + rotasi (logika jadwal + UI)
     5. Musik latar (BGM) Web Audio API
     6. Tambah kartu v4 (aset gambar + seed aditif)
     7. Misi harian & achievement
     8. Profil publik / showcase
     9. Leaderboard koleksi
     10. Pembaruan dokumen (`README.md`, `privacy/page.tsx`) & verifikasi final.
   - *Apakah Master menyetujui urutan ini?*

2. **Leaderboard Koleksi — Identitas Pemain:**
   - **Opsi A (Rekomendasi):** Tampilkan **nama tampilan** (`User.name`, fallback inisial/alias bila kosong; email TIDAK pernah ditampilkan) dengan opsi sembunyikan diri (ikut aturan privasi profil atau toggle di inventaris).
   - **Opsi B:** **Anonim / inisial** secara default untuk semua user (mis. `Z***` atau `Kolektor #A3F1`), hanya user bersangkutan yang melihat penanda `"Anda"`.
   - *Pilihan Master: Opsi A atau Opsi B?*

3. **Profil Publik / Showcase (`/profile/[id]`):**
   - **Opsi A (Rekomendasi):** **Opt-in (`isProfilePublic: false` sebagai default)** — lebih aman untuk privasi pengguna Google OAuth di produksi; pemain mengaktifkan sendiri tombol "Jadikan Profil Publik" untuk mendapat tautan bagikan.
   - **Opsi B:** **Default publik (`isProfilePublic: true`)** — semua akun langsung punya halaman showcase yang bisa diakses dari leaderboard, dengan tombol untuk mengubahnya menjadi privat.
   - *Pilihan Master: Opsi A (opt-in) atau Opsi B (default publik)?*

4. **Target Kartu v4 & Seri Baru:**
   - **Usulan Planner:** **84 → 120 kartu (+36 kartu)** sehingga total **25 seri** (+7 seri baru) + **2 banner event terbatas** (termasuk 2 UR eksklusif event):
     - *Komposisi +36 kartu:* **4 UR** (2 UR seri baru di banner event 1, 2 UR seri baru di banner event 2), **8 SSR**, **12 SR**, **12 R**.
     - *7 Seri Baru yang diusulkan:* **My Hero Academia** (5), **Fullmetal Alchemist: Brotherhood** (5), **Haikyuu!!** (5), **Mob Psycho 100** (4), **Blue Lock** (4), **Kaiju No. 8** (4), **Bocchi the Rock!** (4) + **5 kartu tambahan seri lama** (*Frieren*, *Jujutsu Kaisen*, *Chainsaw Man*, *Spy x Family*, *Solo Leveling*).
     - *Distribusi akhir (120 kartu):* UR 16, SSR 28, SR 39, R 37.
   - *Apakah Master menyetujui target 120 kartu dan daftar 7 seri baru ini?*

5. **Musik Latar (BGM):**
   - **Opsi A (Rekomendasi):** **100% sintesis Web Audio API** di `SoundManager` (pad/arpeggio ambient tenang ber-loop, 0 KB file eksternal, 0 risiko hak cipta, patuh total aturan suara tanpa library baru).
   - **Opsi B:** **File audio kecil** (OGG/MP3 looping < 300 KB berlisensi CC0 dari OpenGameArt/Freesound) yang dimuat ke `AudioBuffer` Web Audio API.
   - *Pilihan Master: Opsi A (sintesis murni) atau Opsi B (file kecil CC0)?*

6. **Rate Limit Endpoint Pull:**
   - **Opsi A:** **Upstash Redis via REST API** (`fetch` langsung ke `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`, tanpa npm package tambahan, dengan fallback DB/memori saat env kosong di lokal) — butuh Master membuat akun/DB gratis Upstash Redis dan mengisi 2 env var di `.env.local` & Vercel.
   - **Opsi B (Tanpa akun/layanan baru):** **PostgreSQL Neon sliding/fixed window** memakai tabel `PullRateLimit` di Neon yang sudah ada — 0 layanan baru, bekerja lintas instance Vercel serverless.
   - *Pilihan Master: Opsi A (Upstash Redis) atau Opsi B (Neon DB rate-limit)?*

---

## Ringkasan Arsitektur & Kontrak Teknis Utama

### A. Ekonomi Misi Harian & Achievement (Patuh Batas Return ≤ ~0,50 Pull/Pull)
- Di v2/v3, expected return duplikat pada koleksi penuh = `0,90×0,2 + 0,082×1 + 0,015×5 + 0,003×15 = 0,382` pull/pull, ditambah streak harian `+2 s/d +10` pull/hari (`+0,10` pada 100 pull).
- **Misi Harian (reset 00:00 WIB, progres dihitung dari `PullHistory` hari kalender WIB berjalan):**
  - `daily-pull-1`: Pull 1x hari ini → `+1 Bonus Pull`
  - `daily-pull-10`: Pull 10x hari ini → `+2 Bonus Pull`
  - `daily-pull-30`: Pull 30x hari ini → `+3 Bonus Pull`
  - Maksimum harian = **+6 Bonus Pull/hari** (`0,20` per pull pada 30 pull; `0,06` per pull pada 100 pull), tidak melampaui keseimbangan ekonomi v2/v3.
- **Achievement Jangka Panjang (klaim 1x seumur hidup akun):**
  - Pull total: `1`, `100`, `500` pull (`+1`, `+5`, `+10`)
  - Koleksi unik: `20`, `50`, `100` kartu unik (`+3`, `+5`, `+10`)
  - Koleksi rarity: `10` SSR unik (`+5`), `3` UR unik (`+8`)
  - Konsistensi: Streak terpanjang `7` hari (`+5`)
- **Keamanan klaim:** Semua klaim memakai Server Action dengan `prisma.$transaction` + `SELECT ... FOR UPDATE` pada `User` + tabel `UserDailyMissionClaim` (`@@unique([userId, missionId, wibDateKey])`) dan `UserAchievementClaim` (`@@unique([userId, achievementId])`) agar kebal *double-claim race condition*.

### B. Banner Event Terbatas & Rotasi
- Memakai kolom `Banner.isActive`, `Banner.startDate`, dan `Banner.endDate` yang sudah ada di `prisma/schema.prisma`.
- `endDate === null` = banner permanen (5 banner v3 dipertahankan utuh). `endDate !== null` = banner event terbatas.
- Relasi `BannerCard`: kartu bertanda `exclusiveToBannerId` (di `seed.ts`) **hanya** dimasukkan ke banner event miliknya (bukan ke banner permanen), sementara banner event tetap memuat pool kartu standar + kartu eksklusifnya.

### C. Daftar File Terdampak (Ringkas)
- **Buat Baru:**
  - `src/lib/rate-limit.ts`, `src/lib/banner-schedule.ts`, `src/lib/missions.ts`, `src/lib/leaderboard.ts`
  - `src/actions/missions.ts`, `src/actions/profile.ts`
  - `src/components/gacha/DailyResetCountdown.tsx`, `src/components/gacha/MissionsView.tsx`, `src/components/gacha/PublicProfileView.tsx`, `src/components/gacha/LeaderboardTable.tsx`
  - `src/components/ui/BgmController.tsx`
  - `src/app/missions/page.tsx`, `src/app/leaderboard/page.tsx`, `src/app/profile/[id]/page.tsx`
  - `public/cards/<36-kartu-v4>.jpg` + `public/cards/<2-banner-event-v4>.jpg` (maks 38 file gambar)
- **Modifikasi:**
  - `prisma/schema.prisma`, `prisma/seed.ts`, `.env.example`
  - `src/actions/gacha.ts`, `src/lib/daily-limit.ts`, `src/lib/sound.ts`
  - `src/app/page.tsx`, `src/app/gacha/page.tsx`, `src/app/inventory/page.tsx`, `src/app/layout.tsx`, `src/app/privacy/page.tsx`
  - `src/components/ui/Navbar.tsx`, `src/components/gacha/BannerView.tsx`, `src/components/gacha/InventoryGrid.tsx`
  - `assets-downloads/ASSETS.md`, `README.md`
- **Beku (Tidak Diubah):**
  - `src/lib/gacha-rates.ts`, `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/prisma.ts`, `src/lib/share-card.ts`, `src/app/history/page.tsx`, `src/components/gacha/PullHistoryList.tsx`, `src/components/gacha/HoloCard.tsx`, `src/components/gacha/SummonAnimation.tsx`, `src/components/gacha/CardPreviewModal.tsx`.

---

## Langkah Eksekusi Berurutan (Atomik, 1–3 File per Langkah)

### Langkah 1 — Backup DB Produksi Neon & Pembaruan Skema Prisma
- **File target (2):** `prisma/schema.prisma`, `.env.example` (serta file backup ekspor non-repo `workspace/exports/gacha-neon-backup-pre-v4.json`).
- **Spesifikasi:**
  - Ekspor seluruh tabel (`User`, `Card`, `Banner`, `BannerCard`, `UserCard`, `PityTracker`, `PullHistory`) dari Neon ke JSON backup dan catat jumlah baris setiap tabel.
  - Tambah di `User` (`prisma/schema.prisma`): `isProfilePublic Boolean @default(false)` (atau `true` sesuai Keputusan #3), `showcaseCardIds String[] @default([])`, `profileBio String?`, serta relasi `dailyMissionClaims UserDailyMissionClaim[]` dan `achievementClaims UserAchievementClaim[]`.
  - Tambah model `UserDailyMissionClaim` (`id`, `userId`, `missionId`, `wibDateKey`, `rewardPulls`, `claimedAt`, `@@unique([userId, missionId, wibDateKey])`, `@@index([userId, wibDateKey])`) dan `UserAchievementClaim` (`id`, `userId`, `achievementId`, `rewardPulls`, `claimedAt`, `@@unique([userId, achievementId])`, `@@index([userId])`).
  - Bila Keputusan #6 memilih Opsi B (Neon DB rate-limit), tambah model `PullRateLimit` (`key String @id`, `count Int`, `windowStart DateTime`). Bila Opsi A (Upstash), tambah `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` di `.env.example`.
  - Jalankan `set -a; . ./.env.local; set +a` lalu `npx prisma db push` (**DILARANG** memakai `--accept-data-loss` atau `migrate reset`) dan `npx prisma generate`.
- **Kriteria validasi:**
  - `npx prisma db push` & `npx prisma generate` exit code `0` tanpa kehilangan baris data lama (`User`, `UserCard`, `PityTracker`, `PullHistory` identik dengan hitungan pra-push).
  - `npx tsc --noEmit` lolos.

### Langkah 2 — Rate Limit Endpoint Pull
- **File target (3):** `src/lib/rate-limit.ts` (baru), `src/actions/gacha.ts`, `src/components/gacha/BannerView.tsx`.
- **Spesifikasi:**
  - `src/lib/rate-limit.ts`: ekspor `checkPullRateLimit(options: { userId: string; ip?: string | null }): Promise<{ allowed: boolean; retryAfterSeconds?: number }>`. Terapkan batas aman bagi pemain normal: maks **20 permintaan / 60 detik** per `userId` dan **60 permintaan / 60 detik** per IP. Gunakan jalur sesuai Keputusan #6 (Upstash REST `fetch` dengan fallback, atau `prisma.pullRateLimit`).
  - `src/actions/gacha.ts`: tambah `"RATE_LIMITED"` pada union `code` di `PullGachaResult`. Panggil `checkPullRateLimit` di `pullGacha` **setelah** validasi sesi dan **sebelum** `prisma.$transaction`; bila ditolak, kembalikan pesan sopan Bahasa Indonesia tanpa memotong kuota/pity.
  - `src/components/gacha/BannerView.tsx`: pastikan status error `"RATE_LIMITED"` tampil di `statusMsg` dan memanggil `soundManager.playError()`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji terisolasi: 1x dan 10x pull normal lolos; simulasikan >20 panggilan beruntun dalam 1 menit → permintaan ke-21 mengembalikan `ok: false, code: "RATE_LIMITED"` dan tidak mengubah `User`/`PullHistory`.

### Langkah 3 — Pengingat Reset Harian 00:00 WIB
- **File target (3):** `src/lib/daily-limit.ts`, `src/components/gacha/DailyResetCountdown.tsx` (baru), `src/components/gacha/BannerView.tsx`.
- **Spesifikasi:**
  - `src/lib/daily-limit.ts`: tambah pure helper `getNextWibMidnightUtcMs(now?: Date): number` dan `getWibResetCountdown(now?: Date): { totalMs: number; hours: number; minutes: number; seconds: number; formatted: string; isUrgent: boolean }` (`isUrgent = totalMs > 0 && totalMs <= 3 * 60 * 60 * 1000`).
  - `src/components/gacha/DailyResetCountdown.tsx`: komponen klien menerima `dailyRemaining`, `isLoggedIn`, `variant?: "inline" | "banner"`. Hitung ticker di `useEffect` (1 detik) agar bebas hydration mismatch dan aman saat route masuk mode `"hidden"` React `<Activity>`. Saat `isUrgent && isLoggedIn && dailyRemaining > 0`, tampilkan pengingat halus bahwa sisa kuota harian akan hangus pukul 00:00 WIB (sementara `bonusPulls` tetap aman). Saat countdown melewati 00:00 WIB, panggil `router.refresh()`.
  - `src/components/gacha/BannerView.tsx`: tampilkan `<DailyResetCountdown>` di kartu "Kuota Harian" dan banner pengingat ringkas di atas showcase saat `isUrgent && dailyRemaining > 0`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Unit check helper `getWibResetCountdown` untuk beberapa timestamp WIB (mis. 23:59:50 WIB → `00:00:10`, `isUrgent: true`; 10:00:00 WIB → `14:00:00`, `isUrgent: false`).
  - Tidak ada console hydration error di `/gacha`.

### Langkah 4 — Helper Jadwal Banner Event & Validasi Server Pull
- **File target (2):** `src/lib/banner-schedule.ts` (baru), `src/actions/gacha.ts`.
- **Spesifikasi:**
  - `src/lib/banner-schedule.ts`: ekspor `buildActiveBannerWhere(now?: Date)` (mengembalikan filter Prisma: `isActive: true`, `startDate: { lte: now }`, `OR: [{ endDate: null }, { endDate: { gt: now } }]`), `isBannerWindowActive(banner: { isActive: boolean; startDate: Date; endDate: Date | null }, now?: Date): boolean`, dan `formatBannerRemainingTime(endDateIso: string, now?: Date): string | null`.
  - `src/actions/gacha.ts`: perbarui query `tx.banner.findFirst` di `pullGacha` untuk memakai `buildActiveBannerWhere(now)` sehingga banner event yang sudah kedaluwarsa (`endDate <= now`) atau belum mulai (`startDate > now`) ditolak di level server.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Unit check `isBannerWindowActive` untuk kasus: permanen (`endDate: null`), event aktif (`startDate < now < endDate`), event belum mulai, dan event berakhir (`endDate <= now`).

### Langkah 5 — Tampilan Banner Event Terbatas & Rotasi di Beranda dan Gacha
- **File target (3):** `src/app/page.tsx`, `src/app/gacha/page.tsx`, `src/components/gacha/BannerView.tsx`.
- **Spesifikasi:**
  - `src/app/page.tsx` (`HomeContent`) & `src/app/gacha/page.tsx` (`GachaContent`): ganti `where: { isActive: true }` menjadi `where: buildActiveBannerWhere(new Date())`, ikutkan `startDate` & `endDate` pada DTO banner (`endDateIso: string | null`), urutkan banner event aktif atau `orderBy: [{ endDate: "asc" }, { startDate: "asc" }]` sehingga banner event tampil menonjol, serta perbarui fallback default `totalCardsCount` bila diperlukan. Pastikan seluruh query tetap di dalam `<Suspense>`.
  - `src/components/gacha/BannerView.tsx`: perluas `BannerItem` dengan `endDateIso?: string | null`; tampilkan badge **"EVENT TERBATAS"** + sisa durasi (`formatBannerRemainingTime`) pada tab dan hero banner jika `endDateIso` tersedia; jaga fallback jika `selectedBannerId` sebelumnya berasal dari banner event yang baru berakhir (`activeBanner` tetap aman ke `banners[0]`).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji tampilan `/` dan `/gacha` desktop (1280×800) & mobile (390×844): tidak ada overflow horizontal pada grid tab/showcase dan badge event terbaca jelas.

### Langkah 6 — Musik Latar (BGM) Web Audio API Terintegrasi Mute Global
- **File target (3):** `src/lib/sound.ts`, `src/components/ui/BgmController.tsx` (baru), `src/components/ui/Navbar.tsx`.
- **Spesifikasi:**
  - `src/lib/sound.ts`: tambah pengontrol BGM pada `SoundManager` (`startBgm()`, `stopBgm()`, `syncBgmWithRoute(isBgmRoute: boolean)`). Implementasikan sesuai Keputusan #5 (rekomendasi: sintesis ambient loop tenang berbasis `OscillatorNode` + `BiquadFilterNode` lowpass + `GainNode` bervolume lembut agar tidak menutupi SFX). Pastikan `setMuted(true)` langsung memutus/mem-fade BGM dan `setMuted(false)` menyalakannya kembali bila berada di rute aktif (`/` atau `/gacha`). Dengarkan `document.visibilitychange` agar BGM berhenti saat tab tidak aktif.
  - `src/components/ui/BgmController.tsx`: komponen klien ringan (`return null`) yang memantau `usePathname()` (aktif di `/` dan `/gacha`, berhenti di rute lain) dan memasang *one-time* listener interaksi pengguna (`pointerdown`/`keydown`) untuk membuka blokir autoplay browser secara sah.
  - `src/components/ui/Navbar.tsx`: pasang `<BgmController />` di dalam `Navbar` sehingga aktif lintas halaman melalui satu kontrol mute yang sama (`soundManager`).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji browser: klik di `/` atau `/gacha` → BGM terdengar lembut; klik tombol mute di `Navbar` → BGM dan SFX keduanya langsung senyap; pindah ke `/inventory` → BGM berhenti; kembali ke `/gacha` → BGM aktif bila tidak di-mute; tanpa error konsol `AudioContext`.

### Langkah 7 — Pengunduhan & Verifikasi Gambar Kartu v4 (Batch 1: Seri Baru 1–4)
- **File target (2 kelompok):** `public/cards/<19-file-kartu-batch-1>.jpg`, `assets-downloads/ASSETS.md`.
- **Spesifikasi:**
  - Unduh 19 gambar portrait dari internet (mengikuti hirarki sumber: Pinterest → AniList CDN → Fandom Wiki / Safebooru `rating:safe` / Zerochan SFW → Pixiv dengan `Referer` tanpa bypass CAPTCHA → MAL → situs resmi). **DILARANG** generate AI.
  - **Analisis kelayakan WAJIB sebelum disimpan:** SFW, berpakaian lengkap (pengecualian dada telanjang hanya untuk karakter laki-laki yang baju default-nya terbuka dan kualitasnya bagus/epik), tanpa pengecualian untuk karakter di bawah umur, karakter ≥ 60% tinggi frame, identitas karakter terverifikasi, tanpa watermark besar, kualitas mengikuti rarity (UR ≥ 1000 px ideal, SSR ≥ 850 px, SR ≥ 700 px, R minimal 500×700 px, JPEG valid 50 KB–1,5 MB).
  - Catat seluruh 19 entri (file, karakter, seri, rarity, dimensi & ukuran aktual, halaman sumber, URL langsung, pemegang hak cipta) ke `assets-downloads/ASSETS.md`.
- **Kriteria validasi:**
  - Skrip cek lokal (PIL/`file`): 19/19 JPEG valid, portrait ≥ 500×700 px, ukuran 50 KB–1,5 MB, tidak menabrak 89 file v3 yang ada.
  - Contact sheet diperiksa secara visual sebelum lanjut ke Langkah 8.

### Langkah 8 — Pengunduhan & Verifikasi Gambar Kartu v4 (Batch 2: Seri Baru 5–7 + Seri Lama + Banner Event)
- **File target (2 kelompok):** `public/cards/<17-file-kartu-batch-2 + 2-banner-event>.jpg`, `assets-downloads/ASSETS.md`.
- **Spesifikasi:**
  - Unduh 17 gambar kartu portrait sisa + 2 visual banner event (`banner-event-*.jpg`, lebar ≥ 800 px, komposisi poster dengan judul tetap terbaca) sesuai aturan gambar Master yang sama dengan Langkah 7.
  - Catat seluruh entri baru ke `assets-downloads/ASSETS.md` dan perbarui ringkasan total aset (dari 89 menjadi 127 file: 120 kartu + 7 banner).
- **Kriteria validasi:**
  - Skrip cek lokal: 100% file di `public/cards/` valid JPEG, ukuran 50 KB–1,5 MB, 120 kartu portrait ≥ 500×700 px, 7 banner lebar ≥ 800 px, tanpa file yatim.
  - Contact sheet Batch 2 + 2 banner event diperiksa secara visual.

### Langkah 9 — Seed Aditif Kartu & Banner Event v4
- **File target (1):** `prisma/seed.ts`.
- **Spesifikasi:**
  - Perluas tipe `SeedBanner` dengan `endDate?: Date | null` dan `SeedCard` dengan `exclusiveToBannerId?: string`.
  - Pertahankan **seluruh 5 banner lama & 84 kartu v3 tanpa mengubah ID/judul/URL/rate-up lama**.
  - Tambah **2 banner event** (`endDate` diatur sesuai jadwal rotasi — mis. Event 1 aktif segera selama 14–30 hari, Event 2 dijadwalkan untuk periode berikutnya atau keduanya aktif bergantian sesuai Keputusan #4) dan **36 kartu baru** (total 120 kartu).
  - Perbarui loop `BannerCard` upsert agar kartu yang memiliki `exclusiveToBannerId` hanya masuk ke banner tersebut, sedangkan kartu standar masuk ke semua banner aktif.
  - Jalankan `set -a; . ./.env.local; set +a && npx prisma db seed` terhadap Neon.
- **Kriteria validasi:**
  - `npx tsc --noEmit` lolos.
  - Verifikasi SQL langsung terhadap Neon: `Card` = 120; `Banner` = 7 (permanen = 5, event = 2); semua `imageUrl` menunjuk file yang eksis di `public/cards/`; jumlah baris `User`, `UserCard`, `PityTracker`, `PullHistory` **tetap sama persis** sebelum dan sesudah seed.

### Langkah 10 — Engine Misi Harian & Achievement (Logika + Server Action)
- **File target (2):** `src/lib/missions.ts` (baru), `src/actions/missions.ts` (baru).
- **Spesifikasi:**
  - `src/lib/missions.ts`: definisikan katalog konstan `DAILY_MISSIONS` (3 misi harian: 1, 10, 30 pull hari ini WIB; total +6 Bonus Pull/hari) dan `ACHIEVEMENTS` (9 achievement jangka panjang), serta pure function `evaluateMissionProgress(input)` untuk menghitung status (`locked` / `claimable` / `claimed`), progres angka, dan target.
  - `src/actions/missions.ts`: ekspor Server Action `claimDailyMission(missionId: string)` dan `claimAchievement(achievementId: string)`. Di dalam `prisma.$transaction`: kunci baris `User` (`SELECT ... FOR UPDATE`), hitung progres nyata dari `PullHistory` / `UserCard` / `User.longestStreak`, validasi target terpenuhi & belum pernah diklaim, sisipkan ke `UserDailyMissionClaim` / `UserAchievementClaim`, naikkan `User.bonusPulls`, dan panggil `revalidatePath` untuk `/missions`, `/gacha`, `/`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji unit `evaluateMissionProgress` + verifikasi matematis bahwa total reward harian tetap di dalam batas ekonomi (≤ ~0,50 pull/pull).

### Langkah 11 — Halaman Misi & Achievement + Link Navigasi
- **File target (3):** `src/app/missions/page.tsx` (baru), `src/components/gacha/MissionsView.tsx` (baru), `src/components/ui/Navbar.tsx`.
- **Spesifikasi:**
  - `src/app/missions/page.tsx`: halaman server dengan pola `<Suspense>` (redirect `/login` bila belum masuk), memuat kuota/bonus user, jumlah pull hari ini (`createdAt >= awal hari WIB`), total pull, jumlah kartu unik, jumlah SSR unik, jumlah UR unik, `longestStreak`, serta daftar klaim dari `UserDailyMissionClaim` & `UserAchievementClaim`.
  - `src/components/gacha/MissionsView.tsx`: tampilkan tab/bagian Misi Harian (lengkap dengan hitung mundur reset WIB) dan Achievement, progress bar per item, tombol **"Klaim +N Bonus Pull"** dengan feedback suara (`soundManager.playClick()` / `playError()`), serta sinkronisasi state `<Activity>` bila props server berubah.
  - `src/components/ui/Navbar.tsx`: tambah tautan navigasi `/missions` ("Misi") secara responsif (ikon + teks di desktop, ringkas tanpa overflow di 390 px).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji alur nyata lokal: pull → progres misi naik → klik klaim → `bonusPulls` bertambah di Navbar & `/gacha` → tombol berubah menjadi `"Diklaim"` dan tidak bisa diklaim ulang (refresh halaman tetap `"Diklaim"`).

### Langkah 12 — Profil Publik / Showcase (Server Action & Halaman Publik)
- **File target (3):** `src/actions/profile.ts` (baru), `src/app/profile/[id]/page.tsx` (baru), `src/components/gacha/PublicProfileView.tsx` (baru).
- **Spesifikasi:**
  - `src/actions/profile.ts`: ekspor `updateProfileShowcase({ isProfilePublic, showcaseCardIds, profileBio })`. Validasi sesi (`getServerSession()`), sanitasi `profileBio` (maks 160 karakter), deduplikasi `showcaseCardIds` (maks 6 kartu), verifikasi di DB bahwa seluruh `cardId` memang dimiliki user di `UserCard`, lalu simpan dan panggil `revalidatePath`.
  - `src/app/profile/[id]/page.tsx`: halaman publik di dalam `<Suspense>`. Ambil profil `User` (HANYA kolom aman: `id`, `name`, `image`, `isProfilePublic`, `showcaseCardIds`, `profileBio`, `longestStreak` — **JANGAN** pernah kirim `email` ke klien!), statistik koleksi dari `UserCard`, dan detail kartu showcase. Jika `isProfilePublic === false` dan viewer bukan pemilik, tampilkan halaman status privat yang sopan.
  - `src/components/gacha/PublicProfileView.tsx`: tampilkan kartu identitas kolektor, ringkasan statistik (kartu unik, UR, SSR, streak terpanjang), dan grid kartu favorit menggunakan `HoloCard` + `CardPreviewModal` (read-only).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji akses `/profile/[id]` saat mode privat (diblokir untuk tamu/user lain, terbuka untuk pemilik) dan saat mode publik (terbuka tanpa menampilkan email di HTML/RSC payload).

### Langkah 13 — Panel Pengaturan Showcase di Halaman Inventaris
- **File target (2):** `src/app/inventory/page.tsx`, `src/components/gacha/InventoryGrid.tsx`.
- **Spesifikasi:**
  - `src/app/inventory/page.tsx`: ambil `user.id`, `user.isProfilePublic`, `user.showcaseCardIds`, `user.profileBio` pada query `user` yang sudah ada dan teruskan sebagai prop `profileSettings` ke `InventoryGrid`.
  - `src/components/gacha/InventoryGrid.tsx`: tambah panel collapsible **"Profil Publik & Showcase"** di atas/bawah ringkasan progres: toggle publik/privat, tombol salin tautan `/profile/${userId}`, input bio singkat, serta mekanisme pin/unpin kartu milik sendiri (maks 6 kartu) yang memanggil `updateProfileShowcase` dengan sinkronisasi state `<Activity>`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji manual di `/inventory`: pin 3 kartu favorit, aktifkan profil publik, simpan → buka tautan `/profile/[id]` → 3 kartu tampil persis sesuai urutan.

### Langkah 14 — Leaderboard Koleksi
- **File target (3):** `src/lib/leaderboard.ts` (baru), `src/app/leaderboard/page.tsx` (baru), `src/components/gacha/LeaderboardTable.tsx` (baru).
- **Spesifikasi:**
  - `src/lib/leaderboard.ts`: ekspor `getCollectionLeaderboard({ viewerUserId, limit = 50 })`. Agregasi `UserCard` + `Card` di sisi server (peringkat utama berdasarkan **kartu unik**, tie-breaker **UR unik**, lalu **SSR unik**, lalu total salinan). Terapkan aturan Keputusan #2 untuk format nama (`full` vs anonim/inisial — tanpa pernah membocorkan `email`). Sertakan tautan ke `/profile/[id]` hanya jika `isProfilePublic === true`. Hitung juga posisi `viewerRank` bila user sedang login.
  - `src/app/leaderboard/page.tsx`: bungkus `LeaderboardContent` dengan `<Suspense>`, ambil sesi opsional + data leaderboard + total katalog kartu aktual.
  - `src/components/gacha/LeaderboardTable.tsx`: tampilkan podium top 3 + daftar peringkat responsif (desktop tabel, mobile kartu rapi tanpa overflow) dengan penanda `"Anda"` pada baris user yang sedang login.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Cek konsistensi angka peringkat terhadap query SQL agregasi langsung di DB.

### Langkah 15 — Navigasi Leaderboard, Footer, Kebijakan Privasi & README
- **File target (3):** `src/app/layout.tsx`, `src/app/privacy/page.tsx`, `README.md` (catatan: bila tautan `/leaderboard` belum masuk ke `Navbar.tsx`, Executor dapat menambahkannya pada Langkah 11 atau memindahkannya ke langkah khusus 1 file `Navbar.tsx` agar batas 3 file tetap dipatuhi!).
- **Spesifikasi:**
  - `src/app/layout.tsx`: tambah tautan **Misi** (`/missions`) dan **Peringkat** (`/leaderboard`) di footer global.
  - `src/app/privacy/page.tsx`: perbarui penjelasan data publik jika profil publik / leaderboard menampilkan nama tampilan dan kartu showcase, termasuk bahwa pengguna dapat menonaktifkan profil publik kapan saja dan email tetap dirahasiakan.
  - `README.md`: perbarui dokumentasi dari v3 (84 kartu / 18 seri / 5 banner) ke v4 (120 kartu / 25 seri / banner event & rotasi, BGM Web Audio API, countdown reset WIB, misi harian & achievement, leaderboard, profil showcase, rate limit pull).
  - Pastikan `Navbar.tsx` juga memiliki tautan ke `/leaderboard` (jika belum ditambahkan di Langkah 11, pecah menjadi sub-langkah 1 file sebelum Langkah 16).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - `grep` memastikan tidak ada referensi usang `84 Karakter` atau `18 Seri` di `README.md` / UI.

### Langkah 16 — Verifikasi Akhir Lokal (Gate Sebelum Push & Deploy)
- **File target (0):** hanya verifikasi & laporan ke Master.
- **Spesifikasi:**
  1. `npx tsc --noEmit` (exit 0)
  2. `npm run lint` (exit 0)
  3. `npm run build` (exit 0; cek seluruh rute: `/`, `/gacha`, `/inventory`, `/history`, `/missions`, `/leaderboard`, `/profile/[id]`, `/login`, `/privacy`)
  4. Smoke test lokal (`npm run start` + `curl`): HTTP 200 untuk rute publik & sampel aset baru
  5. Skrip verifikasi aset gambar: seluruh file di `public/cards/` valid JPEG, ukuran & dimensi sesuai standar
  6. Verifikasi DB Neon: `Card = 120`, `Banner = 7`, seluruh `UserCard`/`PityTracker`/`PullHistory` lama utuh
  7. Uji Playwright/Chromium desktop (`1280×800`) dan mobile (`390×844`): tidak ada overflow horizontal, tidak ada console error, BGM + mute tunggal bekerja, countdown WIB jalan, rate limit bekerja, klaim misi aman, profil publik/privat & leaderboard akurat.
  8. **BERHENTI dan laporkan seluruh bukti ke Master** — push ke GitHub dan deploy Vercel hanya dilakukan setelah Master menyetujui hasil verifikasi lokal.

---

## Di Luar Cakupan v4 (Dilarang Masuk ke Eksekusi)
- **Trading antar pemain** (ditolak Master).
- Perubahan base rate, pity 120/150, 50/50, konversi duplikat, limit harian 100, atau formula streak harian v2/v3.
- Migrasi aset ke Cloudflare R2 (tetap di `public/cards/`).
