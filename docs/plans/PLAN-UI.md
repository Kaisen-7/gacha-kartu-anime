# Rencana Implementasi Perbaikan Tampilan (PLAN-UI) — Mobile & Desktop

> Catatan: disusun oleh Ai Hayasaka (Software Architect / Planner) dari laporan sesi Planner 2026-12-11 10:54 WIB, lalu disimpan ke file ini oleh agen utama — sesi Planner hanya memiliki tool baca, sehingga file ini belum tertulis saat laporan dibuat. Isi rencana di bawah ini adalah teks Planner apa adanya.

Disusun oleh Ai Hayasaka (Software Architect / Planner), berdasarkan `BRIEF-UI.md` dan audit langsung repositori `gacha-kartu-anime` (`next` 16.5.0, `react` 19.3.1, `tailwindcss` 4.3.3, `lucide-react` 1.89.0).

Status persetujuan Master: **BELUM — menunggu keputusan Master pada bagian "Keputusan yang Masih Dibutuhkan Master" sebelum Executor mengeksekusi.**

---

## Aturan Keras Executor (Eiai Nano)

1. **Cakupan ketat:** Hanya perbaikan tampilan, layout responsif, spacing, kontras, konsistensi gambar, dan status/empty state ramah pengguna. **DILARANG** mengubah mekanik gacha (`src/lib/gacha-rates.ts`, `src/actions/gacha.ts`, `src/lib/daily-limit.ts`, `src/lib/missions.ts`), menambah fitur baru, atau menambah fitur trading.
2. **Batas atomik:** Maksimal **1–3 file per langkah**.
3. **Kepatuhan Next.js 16 & `cacheComponents` (`AGENTS.md` & `PLAN-v4.md`):**
   - Baca `node_modules/next/dist/docs/` sebelum menulis kode.
   - **DILARANG** menambah `export const dynamic`, `export const runtime`, atau `export const revalidate`.
   - Seluruh pembacaan `getServerSession()`, `searchParams`, dan query Prisma wajib tetap berada di dalam `<Suspense>`.
   - **Deprecation Next.js 16 (`next/image`):** Prop `priority` sudah **deprecated** di Next.js 16 (`node_modules/next/dist/docs/app/api-reference/components/image.md`). Gunakan `loading="eager"` + `fetchPriority="high"` untuk gambar *above-the-fold* (atau `preload={true}` maksimal untuk satu LCP hero).
   - **React `<Activity>`:** Komponen klien tetap *mounted* saat navigasi (`mode="hidden"`). State UI sementara (seperti drawer menu mobile) wajib dibersihkan lewat `useLayoutEffect` cleanup dan saat `<Link>` diklik agar tidak tertinggal terbuka saat navigasi balik. State yang disinkronkan dengan props server wajib mempertahankan pola `*Override` + perbandingan `base`.
4. **Tanpa kode implementasi di file rencana & backup sebelum timpa aset:** Jika mengganti aset gambar (`banner-frieren.jpg`), backup file lama ke `workspace/exports/gacha-old-cards/` sebelum menimpa.
5. **Validasi setiap langkah kode:** Jalankan `npx tsc --noEmit` dan `npm run lint` setelah setiap langkah. Setelah langkah final, jalankan `npm run build` dan verifikasi **Playwright Desktop `1280×800` + Mobile `390×844`**.
6. **Push GitHub & deploy Vercel hanya setelah Master menyetujui hasil verifikasi lokal.**

---

## Keputusan yang Masih Dibutuhkan Master (`BRIEF-UI.md` §5)

Mohon Master memutuskan 3 poin berikut sebelum eksekusi dimulai:

1. **Spanduk `dbOffline` di `/gacha` (`src/components/gacha/BannerView.tsx` & `src/app/gacha/page.tsx`):**
   - **Opsi A (Rekomendasi Planner):** Tambah 1x retry ringan di server (`gacha/page.tsx`) untuk meredam *cold-start* Neon intermiten **plus** hapus seluruh pesan teknis CLI (`npx prisma db push`, `npx prisma db seed`, `DATABASE_URL`) di semua halaman; ganti dengan banner status ramah beserta tombol `"Coba Muat Ulang"` (`router.refresh()`) yang hanya tampil jika retry tetap gagal.
   - **Opsi B:** Hapus total spanduk `dbOffline` dari `BannerView.tsx` (tetap tampilkan pratinjau banner secara senyap, dan baru tampilkan pesan ramah bila aksi pull gagal).
   - *Pilihan Master: Opsi A atau Opsi B?*

2. **Gambar Banner Frieren (`public/cards/banner-frieren.jpg`):**
   - Saat ini `banner-frieren.jpg` (`1142×1434`, konversi PNG latar putih polos) tampil di hero beranda, grid showcase beranda, tab banner `/gacha`, dan kotak `KARTU RATE UP BANNER (50/50)` sehingga tampak kontras putih/terpotong dibanding banner lain.
   - **Opsi A (Rekomendasi Planner):** Ganti `public/cards/banner-frieren.jpg` dengan *key visual* / poster resmi Frieren berlatar penuh (non-putih polos) yang lulus audit kelayakan gambar Master (SFW, kualitas HD ≥ 800 px lebar, rasio ~3:4) dan perbarui `assets-downloads/ASSETS.md`.
   - **Opsi B:** Pertahankan file `banner-frieren.jpg` yang ada dan hanya perbaiki framing (`object-cover object-top` + bingkai gelap).
   - *Pilihan Master: Opsi A (ganti aset) atau Opsi B (pertahankan aset)?*

3. **Prioritas bila terjadi konflik tampilan Mobile (`390×844`) vs Desktop (`1280×800` / `1920×959`):**
   - **Opsi A (Rekomendasi Planner):** Gunakan tata letak responsif terpisah per breakpoint (`< md` fokus mobile-first: drawer menu, horizontal scroll tab banner, tombol pull bertumpuk penuh; `md+/lg+` fokus desktop grid rapi) agar kedua ukuran viewport optimal tanpa saling mengorbankan.
   - **Opsi B:** Prioritaskan kenyamanan Mobile (`390×844`) terlebih dahulu atau Desktop terlebih dahulu bila ada kompromi visual.
   - *Pilihan Master: Opsi A (terpisah per breakpoint) atau Opsi B?*

---

## Ringkasan Audit & *Ground Truth* Kode Aktual

| Area | Temuan di `BRIEF-UI.md` | Fakta Kode Aktual di Repositori |
|---|---|---|
| Navbar | Risiko 6 tautan tanpa hamburger di `390px` | `src/components/ui/Navbar.tsx`: 6 ikon + logo + mute + pill kuota + bonus + keluar berada dalam satu baris tanpa drawer mobile; target ketuk ikon nav ~28–32 px (< 44 px) dan berisiko overflow di `390px` saat user login. |
| Beranda (`/`) | Tinggi kartu banner tidak rata, slot kosong ke-8 pada grid 7 kartu, spasi longgar, Frieren latar putih | `src/app/page.tsx`: grid `lg:grid-cols-4` berisi 7 item (4 + 3, 1 slot kosong); wrapper `aspect-[3/4]` belum diberi `shrink-0`; hero `py-12 lg:py-20` & `pb-16`; gambar `banner-frieren.jpg` berlatar putih polos. |
| Footer | Kiri membungkus 2 baris sempit, kanan 1 baris | `src/app/layout.tsx`: teks kiri `max-w-xl` membungkus 2 baris berhadapan dengan 7 link `gap-x-5` di kanan pada `sm:flex-row`. |
| Gacha (`/gacha`) | Spanduk teknis `dbOffline`, timer Kuota Harian membungkus redup, tombol pull kontras rendah, dua kolom kurang seimbang, kedipan gambar | `src/components/gacha/BannerView.tsx` & `DailyResetCountdown.tsx`: `dbOffline` menampilkan `npx prisma db push/seed`; `DailyResetCountdown` memakai `text-[10px] text-slate-400`; tombol pull disabled memakai `disabled:opacity-50` di atas gradien terang; `HoloCard` kanan `w-60 sm:w-64` relatif kecil di kolom kanan; `<Image>` belum memakai `loading="eager"` / `fetchPriority="high"`. |
| Peringkat (`/leaderboard`) | Ruang kosong bawah, `"Profil Privat"` redup, header tabel redup | `src/components/gacha/LeaderboardTable.tsx`: `"Profil Privat"` / `"Privat"` memakai `text-slate-500` (`text-[11px]`/`text-xs`) di 3 tempat; `thead` memakai `text-slate-400`; container tabel berakhir dini pada jumlah pemain sedikit. |
| Misi (`/missions`) | Redirect tamu ke `/login` tanpa konteks | `src/app/missions/page.tsx`: `redirect("/login")` tanpa query konteks; sama halnya di `inventory/page.tsx` dan `history/page.tsx`. |
| Login (`/login`) | Tanpa Navbar, ruang kosong besar, tombol Google tanpa logo G, disebut ada email/Lupa sandi | `src/app/(auth)/login/page.tsx` & `LoginCard.tsx`: memang **tidak ada** `<Navbar />`, `min-h-screen justify-center`, tombol memakai ikon `<LogIn />`. **Catatan Ground Truth:** di repo tidak ada form email/password, teks `"Selamat Datang Kembali"`, ataupun `"Lupa kata sandi?"` — hanya Google OAuth. |

---

## Langkah Eksekusi Berurutan (Atomik, 1–3 File per Langkah)

### Langkah 0 — Baseline Audit Playwright (Sebelum Perubahan)
- **File target (0):** Tidak ada perubahan kode (simpan tangkapan layar ke folder non-repo/artefak).
- **Spesifikasi:** Jalankan `npm run build && npm run start` (atau `dev` bila diperlukan), lalu jalankan skrip Playwright headless pada viewport **Desktop `1280×800`** dan **Mobile `390×844`** untuk `/`, `/gacha`, `/leaderboard`, `/login`, `/privacy`, serta cek redirect `/missions`. Catat `scrollWidth > innerWidth`, console error, status gambar, dan ukuran target ketuk tombol/link (< 44 px).
- **Kriteria validasi:** Daftar temuan mobile `390×844` tercatat lengkap dengan tangkapan layar baseline sebelum perbaikan.

### Langkah 1 — Penggantian Aset `banner-frieren.jpg` (Kondisional Keputusan #2 = Opsi A)
- **File target (2):** `public/cards/banner-frieren.jpg`, `assets-downloads/ASSETS.md`.
- **Spesifikasi:**
  - Backup `public/cards/banner-frieren.jpg` lama ke `workspace/exports/gacha-old-cards/banner-frieren-v1.jpg`.
  - Unduh 1 visual poster/key visual resmi *Frieren: Beyond Journey's End* berlatar penuh (non-putih polos, bukan generate AI), lulus analisis kelayakan (SFW, framing wajah utuh untuk `object-top`, kualitas ≥ 800 px lebar, rasio ~3:4 portrait, JPEG valid 50 KB–1,5 MB).
  - Perbarui entri `public/cards/banner-frieren.jpg` pada `assets-downloads/ASSETS.md` (dimensi, ukuran byte, URL sumber, pemegang hak cipta).
- **Kriteria validasi:** Cek file lokal (`file` / Python PIL) memastikan JPEG valid portrait, diperiksa visual pada rasio `3:4` dan thumbnail `24×36` (`h-36 w-24`), tanpa artefak/latar putih polos.

### Langkah 2 — Navbar Mobile Drawer & Penyeimbangan Footer Global
- **File target (2):** `src/components/ui/Navbar.tsx`, `src/app/layout.tsx`.
- **Spesifikasi:**
  - **`src/components/ui/Navbar.tsx`:**
    - Pertahankan tampilan desktop (`md+`) 1 baris dengan 6 link navigasi, kontrol mute, ringkasan kuota/bonus/streak, nama user, dan tombol Keluar. Pastikan link navigasi desktop memiliki area klik minimal `min-h-[40px]` dan status aktif kontras jelas.
    - Pada mobile (`< md`): sembunyikan barisan 6 ikon sempit yang berdesakan; tampilkan Logo (`AnimeCard Gacha` ringkas atau ikon), pill kuota harian ringkas (bila login), tombol Mute (`min-h-[44px] min-w-[44px]`), tombol Masuk/Keluar (`min-h-[44px]`), dan tombol Menu Hamburger (`md:hidden`, `min-h-[44px] min-w-[44px]`, `aria-expanded`, `aria-controls`).
    - Tambah panel drawer/dropdown mobile (`md:hidden`) yang menampilkan ke-6 link navigasi lengkap dengan ikon + label teks (`min-h-[44px]`), indikator aktif, serta badge Bonus Pull / Streak / nama user saat login. Tutup drawer saat `<Link>` diklik dan reset `mobileMenuOpen` melalui `useLayoutEffect` cleanup (kepatuhan React `<Activity>`).
  - **`src/app/layout.tsx`:**
    - Seimbangkan proporsi footer pada desktop (`md:flex-row md:items-center md:justify-between`) dan kurangi padding vertikal (`py-6`).
    - Atur lebar teks kiri (`max-w-md`) agar seimbang dengan blok navigasi kanan (`md:justify-end`), serta beri area klik nyaman pada link footer (`inline-flex min-h-[36px] items-center`).
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright `390×844` dan `1280×800`: tidak ada horizontal overflow (`scrollWidth <= innerWidth`) baik saat tamu maupun saat elemen penuh; tombol hamburger membuka/menutup drawer, link drawer menutup drawer saat navigasi, dan tombol mute/menu ≥ `44×44` px.

### Langkah 3 — Konsistensi Grid 7 Banner, Framing Gambar & Pacing Vertikal Beranda
- **File target (1):** `src/app/page.tsx`.
- **Spesifikasi:**
  - Kencangkan jarak vertikal antar-seksi: hero `py-8 lg:py-12` (dari `py-12 lg:py-20`), section Banner Showcase `pb-10 lg:pb-12` (dari `pb-16`), dan gap hero `gap-8` (dari `gap-10`).
  - Hero featured thumbnail (`h-48 w-32`): tambah `object-top` dan `loading="eager"` + `fetchPriority="high"` (pengganti `priority` yang deprecated di Next.js 16) agar tidak berkedip saat muat awal.
  - Pecah daftar `activeBanners` pada section **Banner Showcase** menjadi dua sub-kelompok visual yang rapi tanpa slot kosong:
    - **Banner Event Terbatas** (`endDateIso !== null`): gunakan `grid-cols-1 gap-4 sm:grid-cols-2` (2 banner event mengisi 2 kolom penuh secara simetris, atau penuh 1 kolom bila tinggal 1).
    - **Banner Permanen** (`endDateIso === null`): gunakan `grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5` (5 banner permanen mengisi tepat 5 kolom pada desktop `1280×800` / `1920×959` tanpa menyisakan slot kosong, serta tetap rapi 2–3 kolom di mobile/tablet). Bila tidak ada pembedaan event/permanen, gunakan tata letak terpusat untuk baris terakhir.
  - Perbaiki konsistensi tinggi kartu banner: tambah `shrink-0` pada container `relative aspect-[3/4] w-full`, gunakan `object-cover object-top` pada `<Image>`, dan beri struktur `flex-1` konsisten pada badan kartu sehingga tinggi gambar dan kartu seragam di setiap baris.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright `1280×800` & `390×844` di `/`: seluruh kartu banner pada satu baris memiliki `boundingBox().height` yang seragam (selisih ≤ 2 px untuk kotak gambar `aspect-[3/4]`), tidak ada slot kosong gantung di baris terakhir desktop, dan `scrollWidth <= innerWidth` di `390px`.

### Langkah 4 — Retry Ringan DB & Pesan Ramah `dbOffline` (Bagian 1)
- **File target (3):** `src/app/gacha/page.tsx`, `src/app/leaderboard/page.tsx`, `src/app/missions/page.tsx`.
- **Spesifikasi:**
  - **`src/app/gacha/page.tsx`:** Tambah helper retry 1x ringan pada query banner awal (jeda ~250 ms bila percobaan pertama gagal karena *cold start* Neon) sebelum menetapkan `dbOffline = true`, tetap di dalam `<Suspense>` tanpa mengubah logika gacha.
  - **`src/app/leaderboard/page.tsx` & `src/app/missions/page.tsx`:** Perhalus kotak pesan `dbOffline` dengan bahasa ramah pengguna (*"Koneksi ke server sedang sibuk. Silakan muat ulang halaman beberapa saat lagi."*) + tautan/aksi muat ulang yang jelas, tanpa teks teknis.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Cek kode: tidak ada string `prisma db` / `DATABASE_URL` tersisa di 3 file ini.

### Langkah 5 — Pesan Ramah `dbOffline` pada Halaman Terproteksi Lainnya (Bagian 2)
- **File target (3):** `src/app/inventory/page.tsx`, `src/app/history/page.tsx`, `src/app/profile/[id]/page.tsx`.
- **Spesifikasi:** Ganti seluruh fallback pesan `dbOffline` yang menyebut `DATABASE_URL` atau `prisma db push` menjadi pesan ramah pengguna Bahasa Indonesia yang konsisten dengan tema kartu status peringatan.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - `rg` memastikan tidak ada referensi CLI Prisma/env di `src/app/`.

### Langkah 6 — Polish Visual, Kontras Tombol, Timer Kuota & Responsif Halaman Gacha
- **File target (2):** `src/components/gacha/BannerView.tsx`, `src/components/gacha/DailyResetCountdown.tsx`.
- **Spesifikasi:**
  - **Spanduk `dbOffline` (`BannerView.tsx`):** Terapkan Keputusan Master #1 — hapus teks teknis `npx prisma db push` & `npx prisma db seed`. Bila Opsi A, ganti dengan status ramah ringkas + tombol `"Muat Ulang"` (`min-h-[36px]`, memanggil `router.refresh()`); bila Opsi B, hilangkan spanduk kuning.
  - **Kartu Kuota Harian (`DailyResetCountdown.tsx` `variant="inline"`):** Naikkan ukuran & kontras teks dari `text-[10px] text-slate-400` menjadi `text-[11px] sm:text-xs font-medium text-sky-100/90`, gunakan `flex flex-wrap items-center gap-x-1.5 gap-y-0.5` dengan timer `font-mono font-bold tabular-nums whitespace-nowrap text-white` (atau `text-amber-200` saat urgent) agar timer tidak pernah pecah di tengah baris.
  - **Tab Multi-Banner (`BannerView.tsx`):** Pada mobile (`< sm`), ubah dari tumpukan 7 baris vertikal menjadi *horizontal snap-scroll rail* (`flex gap-2.5 overflow-x-auto pb-2 snap-x`) dengan lebar item `w-[74vw] max-w-[260px] shrink-0 snap-start` sehingga showcase utama dan tombol pull tetap mudah dijangkau di `390×844`; pada `sm+`, pertahankan grid rapi (`sm:grid-cols-2 lg:grid-cols-4` dengan padding ringkas `p-2.5`) serta pastikan gambar thumbnail tab memakai `object-cover object-top`.
  - **Komposisi Showcase 2 Kolom (`BannerView.tsx`):** Seimbangkan `lg:grid-cols-[1.25fr_1fr] lg:items-center` agar kolom kiri dan kanan setara secara visual. Pada kotak `KARTU RATE UP BANNER (50/50)`, tambahkan `object-cover object-top`, `loading="eager"`, `fetchPriority="high"`, dan latar fallback `bg-slate-900` pada gambar banner `h-36 w-24`. Pada preview kartu UR kolom kanan, tambah pembungkus proporsional (`w-56 sm:w-64 lg:w-[284px]`) dengan bingkai/pendar ambient halus agar tidak terkesan mengambang di ruang kosong.
  - **Tombol Pull (`BannerView.tsx`):** Ubah wadah tombol menjadi `grid grid-cols-1 gap-3 sm:grid-cols-2` agar lebar penuh di mobile (`390px`) dan sejajar di `sm+`, dengan `min-h-[58px]`. Perbaiki kontras: saat `!isLoggedIn`, tombol tetap tampak aktif & mengundang (jangan terkena redup `opacity-50`); gunakan gradien lebih dalam (`from-rose-600 via-rose-500 to-indigo-600`) sehingga teks utama dan subteks (`text-xs font-semibold text-white/95`) memiliki kontras tinggi. Untuk kondisi `disabled` sejati (`isPulling` atau kuota habis), ganti efek pudar di atas gradien dengan gaya disabled kontras terbaca (`disabled:bg-slate-800 disabled:bg-none disabled:text-slate-300 disabled:border disabled:border-white/15 disabled:shadow-none`).
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright `1280×800` & `390×844` di `/gacha`: tidak ada spanduk `npx prisma`; timer `"Reset 00:00 WIB"` dan angka countdown tidak membungkus canggung; tombol pull memenuhi lebar penuh pada `390px`, tinggi ≥ `56px`, kontras terbaca; tidak ada horizontal overflow pada `body`/`main` (`scrollWidth <= innerWidth`), dan gambar utama dimuat tanpa state kosong gelap berkepanjangan.

### Langkah 7 — Kontras & Pacing Halaman Peringkat (`/leaderboard`)
- **File target (2):** `src/components/gacha/LeaderboardTable.tsx`, `src/app/leaderboard/page.tsx`.
- **Spesifikasi:**
  - **`LeaderboardTable.tsx`:**
    - Naikkan kontras header tabel (`thead`): ubah dari `text-slate-400 bg-slate-950/70` menjadi `border-b border-white/15 bg-slate-950/90 text-xs font-bold uppercase tracking-wider text-slate-200`.
    - Naikkan kontras status `"Profil Privat"` / `"Privat"` di ketiga tampilan (podium top 3, baris tabel desktop, dan kartu list mobile) dari `text-slate-500` menjadi pil lembut dengan ikon `<Lock className="h-3 w-3 text-slate-400" />` dan teks `text-xs font-medium text-slate-300` (`border border-white/10 bg-white/5 px-2.5 py-1 rounded-lg`).
    - Pastikan tombol `Showcase` di kartu mobile (`md:hidden`) memiliki area ketuk nyaman (`min-h-[38px]`–`min-h-[44px]`).
    - Tambahkan kartu kaki ringkas di bawah tabel/list berisi total kolektor terperingkat dan ajakan tautan cepat ke `/gacha` (tambah koleksi) serta `/inventory` (aktifkan Profil Publik Showcase), guna menyeimbangkan ruang vertikal saat daftar peringkat belum panjang.
  - **`src/app/leaderboard/page.tsx`:** Rapikan spasi vertikal utama (`py-6 sm:py-8`) agar selaras dengan halaman lain.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright `1280×800` & `390×844` di `/leaderboard`: header tabel dan label `"Profil Privat"` terbaca jelas, podium 3 kolom dan daftar kartu mobile rapi tanpa horizontal overflow.

### Langkah 8 — Parameter Konteks Redirect pada Halaman Terproteksi
- **File target (3):** `src/app/missions/page.tsx`, `src/app/inventory/page.tsx`, `src/app/history/page.tsx`.
- **Spesifikasi:** Ubah `redirect("/login")` menjadi `redirect("/login?from=missions")`, `redirect("/login?from=inventory")`, dan `redirect("/login?from=history")` agar tamu yang dialihkan ke `/login` mendapat informasi konteks halaman yang ingin diakses.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Uji akses `/missions`, `/inventory`, `/history` tanpa sesi mengarah ke `/login?from=...`.

### Langkah 9 — Integrasi Navbar, Konteks Halaman, Proporsi & Logo Google di `/login`
- **File target (2):** `src/app/(auth)/login/page.tsx`, `src/app/(auth)/login/LoginCard.tsx`.
- **Spesifikasi:**
  - **`src/app/(auth)/login/page.tsx`:**
    - Selaraskan layout dengan halaman lain: bungkus dengan `<Navbar user={userSummary} />` (baca `getServerSession()` opsional + ringkasan user hanya di dalam `<Suspense>` sesuai aturan `cacheComponents`, atau fallback `null`), dan gunakan `<main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-8 sm:py-12">` agar footer global dari `layout.tsx` tetap tampil proporsional di bawah dan tidak menyisakan ruang kosong vertikal ekstrem di layar desktop lebar.
    - Terima `searchParams: Promise<{ from?: string }>` dan teruskan ke `<LoginContent searchParams={props.searchParams} />` di dalam `<Suspense>` (ikuti pola `history/page.tsx`).
    - Perbesar target ketuk tautan `"← Kembali ke Beranda"` menjadi `inline-flex min-h-[44px] items-center gap-2` (atau tempatkan rapi di atas kartu).
  - **`src/app/(auth)/login/LoginCard.tsx`:**
    - Tambah prop opsional `redirectFrom?: "missions" | "inventory" | "history" | null`. Bila ada, tampilkan kotak konteks informatif di bagian atas kartu (mis. untuk `"missions"`: *"Masuk untuk melihat Misi Harian & Achievement serta mengklaim Bonus Pull."*).
    - Validasi whitelist `callbackURL` (`missions` → `/missions`, `inventory` → `/inventory`, `history` → `/history`, default → `/gacha`) agar user langsung kembali ke halaman tujuan setelah login Google.
    - Ganti ikon `<LogIn className="h-4 w-4" />` pada tombol `"Masuk dengan Google"` dengan SVG logo `"G"` Google multiwarna (`width="18" height="18"`, `aria-hidden="true"`), dan pastikan tinggi tombol `min-h-[48px]`.
    - *Catatan Ground Truth:* Tidak menambahkan form email/password maupun tautan "Lupa kata sandi?" karena autentikasi aplikasi memang khusus Google OAuth.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright `1280×800` & `390×844` di `/login` dan `/login?from=missions`: Navbar & Footer tampil seragam, kotak konteks misi tampil, logo `"G"` Google tampak jelas pada tombol, target ketuk semua tombol/tautan ≥ `44px`, dan tidak ada horizontal overflow.

### Langkah 10 — Optimasi Pemuatan Gambar Kartu & Pengecekan Mobile Kontrol Misi/Inventaris
- **File target (3):** `src/components/gacha/HoloCard.tsx`, `src/components/gacha/MissionsView.tsx`, `src/components/gacha/InventoryGrid.tsx`.
- **Spesifikasi:**
  - **`HoloCard.tsx`:** Pada `<Image>` untuk `variant !== "grid"` (`reveal` & `preview`), tambahkan `loading="eager"` dan `fetchPriority="high"` (non-deprecated di Next.js 16) agar kartu featured `/gacha` dan modal preview termuat prioritas tanpa kedipan kosong yang lama; pertahankan `loading="lazy"` default untuk `variant === "grid"`.
  - **`MissionsView.tsx` & `InventoryGrid.tsx`:** Pastikan pembungkus kartu statistik dan bar filter (`select`, tombol tab, tombol pin showcase) menggunakan `min-w-0` dan tata letak responsif penuh pada `390px` (tidak ada lebar minimum tetap yang mendorong overflow horizontal pada mobile).
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.

### Langkah 11 — Verifikasi Akhir Lokal & Playwright Desktop + Mobile (Gate Sebelum Push/Deploy)
- **File target (0):** Hanya verifikasi, tangkapan layar, dan laporan ke Master.
- **Spesifikasi:**
  1. `npx tsc --noEmit` (wajib exit `0`).
  2. `npm run lint` (wajib exit `0`, tanpa warning baru terkait `next/image` atau `<Activity>`).
  3. `npm run build` (wajib exit `0`; pastikan seluruh rute termasuk `/`, `/gacha`, `/leaderboard`, `/login`, `/missions`, `/inventory`, `/history`, `/profile/[id]`, `/privacy` lolos build Next.js 16 `cacheComponents`).
  4. Jalankan `npm run start` dan uji Playwright/Chromium pada **Desktop `1280×800`** dan **Mobile `390×844`** untuk seluruh rute publik (`/`, `/gacha`, `/leaderboard`, `/login`, `/login?from=missions`, `/privacy`) + cek redirect tamu dari `/missions`, `/inventory`, `/history`:
     - Cek `document.documentElement.scrollWidth <= window.innerWidth` di setiap rute & viewport.
     - Cek `0` console error dan `0` uncaught page error.
     - Cek seluruh `<img>` terpasang memiliki `complete === true && naturalWidth > 0`.
     - Cek ukuran kotak tombol & tautan interaktif di mobile (target ketuk utama ≥ `44px`).
     - Cek interaktivitas: mobile drawer Navbar buka/tutup & reset saat pindah rute, tab multi-banner `/gacha` bisa digeser di mobile & diganti di desktop, modal Detail Drop Rate & CardPreviewModal bisa dibuka/ditutup di kedua viewport.
  5. **Catat batasan eksplisit:** Jika sesi OAuth Google produksi tidak tersedia di browser headless lokal, nyatakan jujur bahwa tampilan ber-sesi penuh (`/missions`, `/inventory`, `/history` setelah login) baru terverifikasi lewat analisis kode + cek statis, bukan tangkapan layar runtime.
  6. **BERHENTI dan laporkan seluruh hasil verifikasi + tangkapan layar ke Master** — dilarang push/deploy sebelum persetujuan Master.
