# Rencana Implementasi — Website Gacha Kartu Anime / Waifu

Disusun oleh Ai Hayasaka (Software Architect / Planner), dari blueprint
Master (`BLUEPRINT.md` di folder ini). Disetujui Master: BELUM — menunggu
keputusan soal database dan roster kartu (lihat "Keputusan yang
Dibutuhkan Master" di bawah). Dieksekusi oleh Eiai Nano (Senior Software
Engineer / Executor) lewat `agy-orch dispatch`.

Peran Executor (aturan keras, dari Master):
- Patuhi file, nama fungsi, dan arsitektur dalam rencana ini.
- Jangan tambah library eksternal baru tanpa instruksi eksplisit di rencana.
- Setelah setiap perubahan kode, wajib jalankan linter dan test suite
  via terminal.
- Jika error berulang 3 kali pada langkah yang sama, HENTIKAN eksekusi dan
  laporkan log error + analisis penyebab agar Planner merevisi rencana.
- Laporan selesai wajib berisi: Status (BERHASIL / BUTUH REVISI RENCANA),
  File yang Dimodifikasi, Bukti Verifikasi (ringkasan output test
  runner/build dari terminal).
- Model dispatch mengikuti default orchestrator: Planner Neon Medium,
  Executor Hydrogen High (fungsi `profile_model()` di `agy-orch`).
- Dispatch coding WAJIB `AGY_ORCH_AGENT=none
  --dangerously-skip-permissions --mode accept-edits` (aturan dari
  Galeri Diorama: agent default membatasi tool menjadi read-only).

## Ringkasan Arsitektur

Proyek Next.js 16 App Router baru, TypeScript, Tailwind v4, dengan
Prisma ORM ke PostgreSQL, Better Auth (Google + Discord), dan animasi
Motion. Dipilih sesuai blueprint Master; tidak ada penyimpangan stack.

Semua logika gacha (RNG, pity, 50/50, transaksi koin dan inventaris)
berjalan server-side di Server Action (`src/actions/gacha.ts`) dalam
satu `prisma.$transaction`, supaya tidak bisa dimanipulasi dari klien.
Klien hanya menampilkan banner, animasi summon, dan inventaris.

Gambar kartu TIDAK dibuat/digenerate — diunduh dari internet
(perintah Master) ke `public/cards/` untuk MVP, dan dicatat sumber +
lisensinya di `assets-downloads/ASSETS.md`. Pindah ke Cloudflare R2
adalah Phase 5, bukan MVP. Rate limiting Upstash Redis bersifat
opsional dan ditunda ke Phase 5.

Data awal: 1 banner aktif + minimal 12 kartu (3 R, 4 SR, 3 SSR, 2 UR,
salah satu UR adalah kartu Rate Up). Modal awal user 1600 koin,
biaya 160 koin per pull. Drop rate: UR 0,6% (soft pity pull ke-74,
hard pity pull ke-90), SSR 2,4%, SR 12% (garansi minimal 1 SR tiap
10-pull), R 85%. Sistem 50/50 untuk kartu Rate Up.

## Daftar File Terdampak

Proyek baru di workspace/gacha-kartu-anime/ (folder kerja saat ini;
nama repo GitHub ditentukan Master saat push):

- package.json — Buat Baru (via create-next-app, lalu tambah dependensi
  yang tercantum di Langkah 2)
- next.config.ts — Buat Baru (images.remotePatterns hanya bila R2
  dipakai; MVP: tidak ada remote pattern)
- tsconfig.json — Buat Baru (via scaffold, alias @/* ke src/*)
- .env.local — Buat Baru (template nilai kosong; nilai asli TIDAK
  pernah di-commit; lihat Langkah 3)
- .env.example — Buat Baru (daftar variabel yang dibutuhkan, tanpa nilai)
- prisma/schema.prisma — Buat Baru (salin dari blueprint §3, tanpa ubah)
- prisma/seed.ts — Buat Baru
- src/lib/prisma.ts — Buat Baru
- src/lib/auth.ts — Buat Baru
- src/lib/gacha-rates.ts — Buat Baru
- src/lib/auth-client.ts — Buat Baru (client Better Auth, bila diperlukan
  pola resmi Better Auth)
- src/app/layout.tsx — Buat Baru
- src/app/page.tsx — Buat Baru (landing / dashboard)
- src/app/(auth)/login/page.tsx — Buat Baru
- src/app/gacha/page.tsx — Buat Baru
- src/app/inventory/page.tsx — Buat Baru
- src/app/api/auth/[...all]/route.ts — Buat Baru
- src/actions/gacha.ts — Buat Baru
- src/actions/reward.ts — Buat Baru
- src/components/gacha/BannerView.tsx — Buat Baru
- src/components/gacha/SummonAnimation.tsx — Buat Baru
- src/components/gacha/HoloCard.tsx — Buat Baru
- src/components/ui/ (komponen kecil bila diperlukan) — Buat Baru
- public/cards/*.jpg|webp — Buat Baru (hasil unduhan, minimal 12 file)
- assets-downloads/ASSETS.md — Buat Baru (sumber + lisensi tiap gambar)
- README.md — Buat Baru

Tidak ada file di repo lain yang dimodifikasi. File
diorama-gallery, resepedia-build-check, dan antigravity-orchestrator
tidak disentuh.

## Keputusan yang Dibutuhkan Master (sebelum / selama eksekusi)

1. **Database (memblokir Langkah 3, 5, 6).** VM ini TIDAK punya
   PostgreSQL lokal, dan Executor tidak bisa membuat akun Neon
   untuk Master. Pilihan:
   - (a, disarankan) Master membuat database Neon gratis
     (neon.tech) lalu memberikan `DATABASE_URL` (pooled) dan
     `DIRECT_URL` lewat Secure Vault. Executor lalu menjalankan
     `npx prisma db push` dan seed untuk pertama kalinya.
   - (b) Mode dev memakai SQLite file lokal (provider `sqlite` di
     schema dev), Postgres hanya di produksi. Kelemahan: enum
     `Rarity` tidak didukung SQLite (jadi String), dan ada risiko
     migrasi saat pindah provider — hanya dipakai bila Master tidak
     mau membuat akun Neon.
2. **Roster kartu (memblokir Langkah 4 dan 7).** Blueprint tidak
   menyebut karakter/seri apa. Usulan Planner: 12 kartu dari seri
   populer (contoh: Frieren, Solo Leveling, Jujutsu Kaisen,
   Chainsaw Man — disesuaikan saat eksekusi), dengan komposisi
   3 R / 4 SR / 3 SSR / 2 UR. Master boleh mengganti daftarnya
   sepenuhnya — sebutkan karakter dan serinya.
3. **Kredensial auth (memblokir uji login, bukan implementasi).**
   Better Auth Google + Discord butuh `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET`, `DISCORD_CLIENT_ID`,
   `DISCORD_CLIENT_SECRET`, plus `BETTER_AUTH_SECRET` dan
   `BETTER_AUTH_URL`. Executor mengimplementasikan konfigurasi dan
   halaman login dengan nilai placeholder; Master mengisi nilai asli
   lewat Secure Vault sebelum deploy. Tanpa nilai ini, tombol login
   akan gagal di runtime — itu ekspektasi, bukan bug Executor.
4. **Cloudflare R2 (Phase 5, tidak memblokir MVP).** Bila Master
   ingin R2 sejak awal, sediakan `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, dan `R2_PUBLIC_URL`.
   Bila tidak, MVP memakai `public/cards/` dan R2 diputuskan nanti.

## Langkah Eksekusi Berurutan

### 1. Scaffold proyek
Target: package.json, tsconfig.json, src/app/layout.tsx,
src/app/page.tsx (sementara), .gitignore.
Spesifikasi: scaffold Next.js 16 App Router + TypeScript + Tailwind
v4 + ESLint di folder ini, tanpa menimpa BLUEPRINT.md dan
assets-downloads/ yang sudah ada (create-next-app menolak folder tak
kosong — pakai pola yang sama seperti Galeri Diorama: scaffold ke
subfolder sementara lalu pindahkan isinya ke root, lalu hapus
subfolder). page.tsx sementara hanya menampilkan teks statis.
Input: perintah scaffold. Output: proyek yang bisa npm run dev dan
npm run build tanpa error.
Kriteria validasi: npm run lint (atau tsc --noEmit) lolos, npm run
build lolos, halaman root menampilkan teks sementara.
Catatan: JANGAN membuat akun atau layanan eksternal apa pun di
langkah ini.

### 2. Tambah dependensi
Target: package.json.
Spesifikasi: tambah hanya dependensi ini, tidak ada library lain
tanpa revisi rencana: `prisma` + `@prisma/client` (PIN ke versi 6.x,
mis. 6.19.x — skema blueprint memakai format Prisma 6, JANGAN pakai
Prisma 7 tanpa revisi rencana), `motion` (paket `motion/react`),
`lucide-react`, `better-auth`. Tidak ada library UI tambahan.
Kriteria validasi: npm install berhasil tanpa konflik peer dependency
React 19, npm run build tetap lolos.
Catatan: Prisma 7 mengubah format konfigurasi (prisma.config.ts)
dan tidak cocok dengan skema di blueprint — bila npm memasang
Prisma 7 secara default, turunkan ke 6.x secara eksplisit.

### 3. Variabel lingkungan (template saja)
Target: .env.local, .env.example.
Spesifikasi: .env.example berisi daftar variabel tanpa nilai:
`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`,
`BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`. .env.local berisi
template yang sama dengan nilai placeholder kosong. JANGAN menulis
kredensial asli apa pun ke file ini — nilai asli hanya masuk lewat
Master (Secure Vault) dan tidak pernah di-commit.
Kriteria validasi: .env.local tercantum di .gitignore (bawaan
scaffold Next.js sudah mengabaikan .env* — verifikasi), .env.example
lengkap dan tidak berisi nilai rahasia.

### 4. Unduh aset gambar kartu (dari internet, JANGAN generate)
Target: public/cards/ (minimal 12 file), assets-downloads/ASSETS.md.
Spesifikasi: unduh gambar karakter anime dari internet sesuai roster
yang disetujui Master (lihat Keputusan no. 2). Syarat tiap gambar:
format JPG/WebP, ukuran file di bawah 500 KB per gambar bila
memungkinkan, rasio potret (2:3) untuk kartu, SFW, dan benar-benar
karakter yang dimaksud (verifikasi visual dari nama file / halaman
sumber). Sumber yang diutamakan: artwork resmi lewat wiki seri
(Fandom), AniList, atau MyAnimeList — catat URL sumber tiap gambar
di ASSETS.md beserta pemegang hak ciptanya. JANGAN memakai
generator gambar AI dan JANGAN membuat gambar sendiri. Bila satu
gambar gagal diunduh atau tidak ditemukan yang cocok, laporkan dan
ganti dengan karakter lain dari seri yang sama — jangan diam-diam
memakai gambar yang salah karakter.
Kriteria validasi: 12 file ada di public/cards/, tiap file bisa
dibuka sebagai gambar valid (periksa header dan ukuran), ASSETS.md
mencatat sumber tiap file, tidak ada file hasil generate AI.

### 5. Skema Prisma dan koneksi database
Target: prisma/schema.prisma, src/lib/prisma.ts.
Spesifikasi: salin skema dari blueprint §3 TANPA mengubah model,
field, relasi, atau nilai default (User.coins 1600, costPerPull 160,
enum Rarity R/SR/SSR/UR, unique [userId, bannerId] pada PityTracker,
unique [userId, cardId] pada UserCard). src/lib/prisma.ts adalah
singleton PrismaClient pola resmi (globalThis, hindari instance
ganda di dev). Jalankan `npx prisma generate` dan `npx prisma db
push` HANYA bila DATABASE_URL sudah tersedia (Keputusan no. 1a);
bila belum tersedia, hentikan langkah ini di titik itu dan laporkan
sebagai BLOKIR — jangan beralih diam-diam ke SQLite (itu Keputusan
no. 1b yang harus dipilih Master dulu).
Kriteria validasi: `npx prisma generate` lolos tanpa error,
`npx prisma db push` lolos (bila DB tersedia) dan tabel User, Card,
Banner, BannerCard, UserCard, PityTracker, PullHistory terbentuk.

### 6. Seed data awal
Target: prisma/seed.ts.
Spesifikasi: seed membuat 1 banner aktif dan minimal 12 kartu
(3 R, 4 SR, 3 SSR, 2 UR; satu UR adalah Rate Up) dengan imageUrl
menunjuk file lokal di public/cards/ (format `/cards/nama-file.jpg`)
untuk MVP. Seed harus idempotent (bisa dijalankan ulang tanpa
duplikat — pakai upsert berdasarkan nama kartu + banner). Jalankan
`npx prisma db seed` HANYA bila Langkah 5 berhasil dengan DB.
Kriteria validasi: seed lolos, query memastikan jumlah kartu dan
banner sesuai, jalankan seed dua kali dan pastikan tidak ada
duplikat.

### 7. Autentikasi Better Auth
Target: src/lib/auth.ts, src/app/api/auth/[...all]/route.ts,
src/app/(auth)/login/page.tsx, src/lib/auth-client.ts (bila perlu).
Spesifikasi: konfigurasi Better Auth mengikuti pola resmi:
database Prisma adapter, provider Google dan Discord, secret dari
env. Route handler `[...all]` memakai pola resmi Better Auth untuk
App Router. Halaman login menampilkan tombol "Masuk dengan Google"
dan "Masuk dengan Discord" plus pesan bila provider belum
dikonfigurasi (env kosong). Session dipakai Server Action gacha
untuk validasi user.
Kriteria validasi: tsc --noEmit lolos, npm run build lolos, halaman
/login tampil dengan kedua tombol; uji login nyata TIDAK bisa
dilakukan tanpa kredensial Master (Keputusan no. 3) — laporkan
sebagai "belum terverifikasi live", bukan sebagai berhasil.

### 8. Konstanta rate dan logika gacha
Target: src/lib/gacha-rates.ts, src/actions/gacha.ts.
Spesifikasi: gacha-rates.ts berisi konstanta: UR 0,006, SSR 0,024,
SR 0,12, R 0,85; soft pity mulai pull ke-74, hard pity pull ke-90;
costPerPull 160; garansi minimal 1 SR tiap 10-pull. gacha.ts berisi
Server Action `pullGacha(bannerId, count: 1 | 10)` yang:
(1) validasi sesi (tanpa sesi -> error), (2) cek saldo
(user.coins < costPerPull * count -> error), (3) ambil PityTracker
dan BannerCard, (4) loop RNG per pull dengan `crypto.randomInt`
(bukan Math.random untuk penentuan rarity), naikkan pityCount,
terapkan soft pity (peluang UR naik bertahap dari pull 74 ke 90)
dan hard pity (pull 90 dijamin UR), reset pityCount ke 0 bila
dapat UR, terapkan 50/50 Rate Up lewat `isGuaranteed`,
(5) eksekusi SEMUA perubahan dalam satu `prisma.$transaction`
(kurangi koin, upsert UserCard, update PityTracker, tulis
PullHistory), (6) return array kartu + sisa koin. Fungsi RNG
murni (pilih rarity dari angka acak + pity) dipisah agar bisa
diuji tanpa database.
Kriteria validasi: tsc --noEmit lolos; uji unit/manual fungsi RNG
murni: simulasi 10.000 pull mencatat distribusi mendekati rate
(UR ~0,6% di luar pity, tidak ada pull ke-90 tanpa UR), 10-pull
selalu berisi minimal 1 SR; uji transaksi dengan DB (bila tersedia):
saldo berkurang tepat, duplikat menambah quantity bukan baris baru.

### 9. Klaim koin harian
Target: src/actions/reward.ts.
Spesifikasi: Server Action `claimDaily()` — validasi sesi, cek
`lastDailyAt`: bila sudah klaim dalam 24 jam terakhir -> error
dengan pesan kapan bisa klaim lagi; bila belum, tambah koin
(sebesar 160, setara 1 pull — nilai ini dari blueprint? TIDAK,
blueprint tidak menyebut nominalnya; nilai 160 dipakai sebagai
keputusan Planner dan dicatat di sini) dan set `lastDailyAt = now()`
dalam satu transaksi.
Kriteria validasi: tsc --noEmit lolos; uji dengan DB (bila tersedia):
klaim pertama berhasil +160, klaim kedua dalam 24 jam gagal.

### 10. Halaman gacha dan animasi summon
Target: src/app/gacha/page.tsx,
src/components/gacha/BannerView.tsx,
src/components/gacha/SummonAnimation.tsx.
Spesifikasi: halaman /gacha menampilkan gambar banner aktif, sisa
koin, tombol 1x Pull dan 10x Pull, indikator pity (mis. "Pity:
42 / 90"), dan modal Detail Drop Rate. Tombol pull memanggil
Server Action dan menampilkan SummonAnimation dengan hasil.
SummonAnimation: aura awal berwarna sesuai rarity tertinggi
(Biru = R, Ungu = SR, Emas = SSR, Pelangi/Merah = UR), tombol Skip
di pojok kanan atas, efek card flip 3D saat kartu dibuka satu per
satu atau sekaligus (Motion). Bila user belum login, tombol pull
mengarahkan ke /login.
Kriteria validasi: npm run build lolos, halaman /gacha tampil
tanpa error saat DB tersedia; animasi diverifikasi visual lewat
screenshot headless (bila memungkinkan) atau dilaporkan sebagai
"belum terverifikasi visual".

### 11. Komponen kartu holografik
Target: src/components/gacha/HoloCard.tsx.
Spesifikasi: komponen kartu 3D/holografik — gambar kartu, nama,
seri, badge rarity, dan (khusus SSR dan UR) efek tilt mengikuti
kursor + kilau gradien holografik memakai CSS + Motion. Kartu R/SR
tampil tanpa efek tilt.
Kriteria validasi: tsc --noEmit lolos, komponen dipakai di
SummonAnimation dan inventory, tidak ada error di konsol.

### 12. Halaman inventaris
Target: src/app/inventory/page.tsx.
Spesifikasi: grid koleksi kartu milik user (dari UserCard +
Card), filter berdasarkan Rarity dan Series, badge jumlah duplikat
(mis. x3). Bila belum login, arahkan ke /login. Bila koleksi
kosong, tampilkan pesan dan tautan ke /gacha.
Kriteria validasi: npm run build lolos, halaman tampil tanpa error
saat DB tersedia dan user punya kartu (uji setelah seed + pull).

### 13. Landing / dashboard
Target: src/app/page.tsx.
Spesifikasi: ganti teks sementara Langkah 1 dengan landing page:
judul, deskripsi singkat, tombol ke /gacha dan /inventory, dan
(tanpa login) ajakan masuk. Tampilkan banner aktif bila ada.
Kriteria validasi: npm run build lolos, halaman root tampil benar.

### 14. README dan verifikasi akhir
Target: README.md.
Spesifikasi: README berisi cara menjalankan (npm install, isi
.env.local, prisma db push, prisma db seed, npm run dev), cara
menambah kartu (tambah file ke public/cards/ + entri seed),
cara deploy ke Vercel, dan daftar hal yang masih butuh kredensial
Master (Neon, Google/Discord OAuth, R2 bila dipakai). Verifikasi
akhir: npm run lint, tsc --noEmit, npm run build — ketiganya
lolos; smoke test halaman /, /gacha, /inventory, /login dengan
`next start` (HTTP 200).
Kriteria validasi: ketiga perintah lolos, smoke test 200 di semua
halaman, README bisa diikuti dari nol oleh orang lain.

## Risiko & Edge Cases

- Kredensial eksternal adalah blokir terbesar: tanpa DATABASE_URL,
  Langkah 5-6 dan uji DB Langkah 8-9/12 tidak bisa jalan; tanpa
  OAuth client, login nyata tidak bisa diuji. Ini bukan kegagalan
  Executor — laporkan sebagai BLOKIR dengan nama persis yang
  dibutuhkan, dan lanjutkan langkah yang tidak butuh DB (scaffold,
  dependensi, UI) bila Master mengizinkan.
- Prisma 7 vs 6: bila Executor tanpa sengaja memasang Prisma 7,
  skema blueprint tidak berlaku. Pin ke 6.x adalah bagian dari
  rencana; pelanggaran ini wajib dilaporkan, bukan diakali.
- Better Auth + Prisma adapter: versi adapter harus cocok dengan
  versi better-auth yang dipasang; bila terjadi konflik peer
  dependency React 19, hentikan dan minta revisi rencana, jangan
  memaksa dengan flag install yang mengabaikan peer dependency.
- RNG di klien dilarang: bila ada angka acak untuk rarity di file
  komponen klien, itu cacat keamanan — semua RNG harus di
  src/actions/gacha.ts. Executor harus memastikan tidak ada
  `Math.random()` untuk penentuan rarity di luar fungsi server.
- Race condition pull ganda: dua klik pull bersamaan bisa
  menggandakan pengurangan koin bila tidak dalam transaksi. Satu
  `prisma.$transaction` per pull adalah syarat, bukan optimasi.
- Gambar berhak cipta: artwork anime adalah milik pemegang haknya.
  Proyek ini adalah fan project Master; Executor hanya mengunduh
  dari sumber publik dan mencatat sumber + atribusi di ASSETS.md,
  dan tidak mengklaim kepemilikan artwork. Bila Master ingin
  memakai art ini secara komersial, itu keputusan dan risiko Master
  sendiri — Planner mencatatnya di sini, bukan melarang.
- Gambar NSFW / salah karakter: sumber unduhan harus diverifikasi
  satu per satu. Bila ragu, jangan pakai gambar itu.
- Banner dan kartu Rate Up: satu banner aktif dengan satu UR Rate Up
  adalah asumsi MVP. Bila Master ingin multi-banner, itu revisi
  rencana, bukan tambahan diam-diam.
- Kuota Executor: profil eiai-nano (Hydrogen High) per 2026-12-10
  pagi: mingguan 25% tersisa — jendela mingguan mepet. Bila dispatch
  gagal karena kuota, fallback ke ai-hayasaka (Neon Medium) hanya
  untuk tanya-jawab, BUKAN untuk eksekusi kode berat; laporkan ke
  Master bila kuota mingguan Executor habis sebelum proyek selesai.
