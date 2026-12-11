# Rencana Implementasi Responsivitas Penuh (`PLAN-responsif.md`)

> Catatan: disusun oleh Ai Hayasaka (Software Architect / Planner) dari laporan sesi Planner 2026-12-11 16:35 WIB, lalu disimpan ke file ini oleh agen utama — sesi Planner hanya memiliki tool baca, sehingga file ini belum tertulis saat laporan dibuat. Isi rencana di bawah ini adalah teks Planner apa adanya.

Disusun oleh **Ai Hayasaka** (Software Architect / Planner) berdasarkan `BRIEF-responsif.md` (perintah Master 2026-12-11 16:30 WIB) dan audit langsung repositori `gacha-kartu-anime` (`next` 16.5.0, `react` 19.3.1, `tailwindcss` 4.3.3, `motion` 15.0.2).

Status persetujuan Master: **BELUM — menunggu keputusan Master pada bagian "Keputusan yang Masih Membutuhkan Master" sebelum Executor mengeksekusi.**

---

## 1. Aturan Keras Executor

1. **Kepatuhan Next.js 16 & `cacheComponents`:**
   - Wajib baca `node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md` sebelum mengubah kode.
   - **DILARANG** menambah `export const dynamic`, `export const runtime`, atau `export const revalidate` di rute mana pun (`next.config.ts` mengaktifkan `cacheComponents: true` & `partialPrefetching: true`).
   - Pertahankan seluruh pembacaan sesi dan query DB di dalam `<Suspense>` serta pola sinkronisasi state `*Override` + perbandingan `base` (untuk React `<Activity>`).
2. **Batasan Ketat:**
   - **HANYA** tampilan, layout, spacing, tipografi responsif, target ketuk, dan perilaku breakpoint.
   - **DILARANG** mengubah mekanik gacha (`src/lib/gacha-rates.ts`, `src/actions/gacha.ts`), menambah fitur baru, mengubah isi/konten teks halaman, mengubah skema Prisma/DB, atau menambah library eksternal baru.
   - Maksimal **1–3 file per langkah**.
3. **Gerbang Validasi:**
   - Setelah setiap langkah kode, jalankan `npx tsc --noEmit` dan `npm run lint` (wajib exit code `0`).
   - **Push GitHub & deploy Vercel HANYA dilakukan setelah Master menyetujui hasil verifikasi lokal.**

---

## 2. Audit Temuan Responsif per Rute × Breakpoint

Keterangan tingkat keparahan: **KRITIS** (overflow horizontal / elemen terpotong atau tidak bisa di-scroll), **SEDANG** (komponen terjepit / target ketuk < 44 px di mobile / proporsi kolom janggal), **RINGAN** (spacing atau kerapian minor).

### A. Global Shell — `Navbar.tsx` & `layout.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **KRITIS** | `<Link href="/">` memiliki `shrink-0` sambil menampilkan ikon + teks `"AnimeCard Gacha"` (~158 px) sehingga `truncate` tidak bekerja; digabung dengan sisi kanan saat login (pill kuota + mute 44 px + tombol keluar + hamburger 44 px ≈ 222 px) menghasilkan lebar total ~412 px → **overflow horizontal di 360 px (+52 px) dan 390 px (+22 px)** (dan ~374 px saat tamu → overflow di 360 px). | `Navbar.tsx` L91-L227 |
| Tablet 768 (`md`) | **KRITIS** | Navigasi 6 tautan penuh muncul mulai `md:flex` (~568 px bersama logo), ditambah sisi kanan saat login (pill kuota + pill bonus `md:flex` + mute + tombol `"Keluar"` ≈ 282 px) → total ~898 px → **overflow horizontal parah (+130 px) di Tablet 768 px**. | `Navbar.tsx` L105-L200 |
| Mobile 360 / 390 | **SEDANG** | Seluruh 7 tautan footer memakai `min-h-[36px]`, di bawah standar target ketuk 44 px di mobile. | `layout.tsx` L45-L86 |
| Desktop 1280 / 1920 | Aman | Container `max-w-6xl` terpusat rapi. | `Navbar.tsx` L89 |

### B. Rute `/` — `page.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **KRITIS** | Kartu pratinjau banner di hero memaksa `flex items-center gap-5` dengan poster `w-32` (128 px) di sebelah paragraf berisi daftar 25 seri anime tanpa `min-w-0`. Di 360 px, kolom teks terjepit menjadi ~132 px sehingga daftar seri melar vertikal ekstrem. | `page.tsx` L225-L288 |
| Mobile 360 / 390 | **SEDANG** | `h1` `text-4xl` terlalu padat di 360 px; tautan `"Pilih banner & summon"`, `"Buka Halaman Gacha"`, dan `"Summon di banner ini"` memakai `min-h-[36px]`/`min-h-[40px]` atau tanpa `min-h-[44px]`. | `page.tsx` L151-L429 |
| Mobile 360 | **RINGAN** | Kartu banner event (`w-28` + `p-4`) dan grid permanen (`gap-4`, `p-3.5`) cukup rapat di 360 px; badge `EVENT TERBATAS` perlu `max-w-full` agar aman dari teks durasi panjang. | `page.tsx` L332-L429 |
| Tablet 768 / 1280 / 1920 | Aman | Grid hero 1→2 kolom (`lg`), event 1→2 kolom (`sm`), permanen 2→3→5 kolom sudah proporsional. | `page.tsx` L144-L390 |

### C. Rute `/gacha` — `gacha/page.tsx`, `BannerView.tsx`, `SummonAnimation.tsx`, `CardPreviewModal.tsx`, `HoloCard.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 & Desktop 1280×800 | **KRITIS** | `SummonAnimation` memakai `flex flex-col items-center justify-center overflow-y-auto`. Saat fase `summary` (10 kartu = 5 baris di mobile + tombol aksi + panel share link) melebihi tinggi viewport, `justify-center` memotong bagian atas konten sehingga judul tidak bisa di-scroll sampai puncak dan bertabrakan dengan tombol `Tutup` (`fixed right-4 top-4`). | `SummonAnimation.tsx` L375-L405, L757-L926 |
| Mobile 360 / 390 | **KRITIS** | `CardPreviewModal` memiliki bug `justify-center overflow-y-auto` yang sama: kartu `w-[min(82vw,340px)]` + 5 tombol aksi (wrap 2–3 baris) dapat memotong bagian atas kartu pada layar pendek. | `CardPreviewModal.tsx` L85-L180 |
| Mobile 360 / 390 | **SEDANG** | Di `SummonAnimation` (v5): (1) tombol `Unduh Gambar`, `Bagikan Tautan`, `Kembali ke Banner` tidak simetris saat wrap di mobile; (2) tombol `Buka` & `Cabut` pada `active-share-link-box` hanya `min-h-[38px]`; (3) fase `aura` & `reveal` dengan partikel `UR_PARTICLES` (`±150 px`) perlu pengamanan clip & skala halus agar tidak menyentuh tepi viewport 360 px. | `SummonAnimation.tsx` L416-L648, L825-L898 |
| Tablet 768 (`md`) | **SEDANG** | Grid ringkasan 10 kartu di `SummonAnimation` memakai `md:grid-cols-5` (lebar per kartu ~134 px di 768 px — agak sempit untuk badge `DUPLIKAT` + `Rate Up`). | `SummonAnimation.tsx` L781-L787 |
| Mobile 360 / 390 | **SEDANG** | Di `BannerView`: (1) wrapper showcase utama belum memiliki `overflow-hidden` terhadap glow dekoratif `-inset-3 blur-xl`; (2) tombol `Muat Ulang` (`36 px`), `Detail Drop Rate` (`40 px`), input pencarian modal drop rate (`38 px`, `text-xs` memicu auto-zoom iOS), dan `<summary>` (`42 px`) belum memenuhi target ketuk 44 px. | `BannerView.tsx` L249-L348, L433-L601, L730-L775 |
| Mobile 360 / 390 | **RINGAN** | Sisi belakang `HoloCard` (saat dibalik) belum memiliki `min-h-0 flex-1 overflow-y-auto` pada blok deskripsi sehingga deskripsi panjang berisiko mendorong footer petunjuk balik. | `HoloCard.tsx` L519-L558 |

### D. Rute `/inventory` — `inventory/page.tsx` & `InventoryGrid.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **SEDANG** | Dropdown `Seri` dan `Urut` dipaksa `flex-1` dalam satu baris `flex-wrap`, sehingga di 360 px masing-masing `<select>` hanya kebagian ~110 px dan memotong nama seri panjang. | `InventoryGrid.tsx` L735-L770 |
| Mobile 360 / 390 | **SEDANG** | Input pencarian v5 (`min-h-[40px] text-xs`, rawan auto-zoom iOS), tombol clear `X` (`h-7 w-7` = 28 px), tombol filter rarity (`36 px`), dropdown (`36 px`), tombol panel Showcase (`40 px`), tombol lepas pin `X` (~18 px), dan tombol `Pin`/`Detail` di bawah kartu (`34 px`, label `"Showcase"` terpotong di 360 px) masih di bawah standar ketuk 44 px. | `InventoryGrid.tsx` L523-L645, L689-L769, L817-L888 |
| Mobile 360 | **RINGAN** | Baris judul progres katalog belum memakai `flex-wrap gap-1.5`; `h1` halaman `text-3xl` dan tombol `Muat Ulang` `min-h-[38px]`. | `InventoryGrid.tsx` L439-L444, `inventory/page.tsx` L149-L169 |
| Tablet 768 / 1280 / 1920 | Aman | Grid kartu 2→3→4→5 kolom pas untuk 120 kartu. | `InventoryGrid.tsx` L783, L830 |

### E. Rute `/cards/[id]` (v5) — `cards/[id]/page.tsx` & `CardDetailView.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **SEDANG** | (1) Header `"Kartu Lain dari {card.series}"` + `"Lihat Semua di Katalog →"` dan header `"Banner Aktif"` + `"Buka Halaman Gacha"` memakai `flex justify-between` tanpa `flex-wrap`, sehingga judul seri panjang menjepit tautan kanan; (2) Chip tautan banner aktif tidak memakai `flex-wrap max-w-full`, rawan memaksa lebar bila judul banner panjang + badge `RATE UP` + `EVENT`. | `CardDetailView.tsx` L236-L296 |
| Mobile 360 / 390 | **SEDANG** | Tautan `"Kembali ke Inventaris & Katalog"`, `"Muat Ulang"` (`38 px`), `"Balik Kartu"` (`40 px`), `"Masuk ke Akun"` (`38 px`), chip banner (`38 px`), dan tautan header belum memenuhi target ketuk 44 px. | `cards/[id]/page.tsx` L177-L197, `CardDetailView.tsx` L103-L296 |
| Tablet 768 / 1280 / 1920 | Aman | Hero 1→2 kolom (`lg:grid-cols-[340px_1fr]`) dan grid terkait 2→3→4 kolom rapi. | `CardDetailView.tsx` L78, L297 |

### F. Rute `/pull/[token]` (v5) — `pull/[token]/page.tsx` & `SharedPullView.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **SEDANG** | (1) Tautan `"Kembali ke Halaman Gacha"`, `"Muat Ulang"` (`38 px`), `"Cabut Tautan"` (`40 px`), `"Ya, Cabut"` (`38 px`), dan `"Batal"` (`38 px`) di bawah 44 px; (2) Tombol aksi header (`Salin Tautan` & `Coba Summon di AnimeCard Gacha`) wrap dengan lebar tak seimbang di 360 px. | `pull/[token]/page.tsx` L153-L173, `SharedPullView.tsx` L147-L221 |
| Mobile / Tablet | **RINGAN** | Skeleton fallback memakai `sm:grid-cols-5` sementara grid aktual memakai `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5` (memicu layout shift saat hydration). | `pull/[token]/page.tsx` L208 |

### G. Rute `/history` — `history/page.tsx` & `PullHistoryList.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **KRITIS** | Baris pagination (`flex items-center justify-between gap-3` tanpa `flex-wrap`): tombol `"Sebelumnya"` + `"Halaman X / Y (N entri)"` + `"Berikutnya"` berjumlah ~435 px → **overflow atau terjepit parah di 360 px dan 390 px**. | `PullHistoryList.tsx` L343-L382 |
| Mobile 360 / 390 | **SEDANG** | `<label>` filter banner tidak memiliki `min-w-0` sehingga `<select>` dengan judul banner panjang berisiko mendorong lebar; tombol filter rarity & select memakai `min-h-[36px]`; tombol `Muat Ulang` `38 px`. | `PullHistoryList.tsx` L228-L259, `history/page.tsx` L173-L193 |
| Tablet 768 / 1280 / 1920 | Aman | Kartu entri dan statistik rapi. | `PullHistoryList.tsx` L158-L339 |

### H. Rute `/leaderboard` — `leaderboard/page.tsx` & `LeaderboardTable.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Tablet 768 (`md`) | **KRITIS** | Tabel desktop 8 kolom tampil mulai `md:block` dengan `overflow-hidden` (tanpa scroll horizontal). Di 768 px (lebar isi 736 px), 8 kolom × `px-4` + data membutuhkan ~780–850 px → **kolom kanan (`Profil`) terpotong**. | `LeaderboardTable.tsx` L170-L247 |
| Mobile 360 / 390 | **SEDANG** | Link `"Atur Profil Publik →"` dan `"Showcase"` di kartu podium (`36 px`) di bawah 44 px; tombol `Muat Ulang` `38 px`. | `LeaderboardTable.tsx` L93-L157, `leaderboard/page.tsx` L80-L100 |

### I. Rute `/profile/[id]` — `profile/[id]/page.tsx` & `PublicProfileView.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Tablet 768 (`md`) | **KRITIS** | Grid showcase memakai `md:grid-cols-6` → di 768 px setiap kartu hanya kebagian **~109 px** sehingga badge, bintang, nama, dan pill seri `HoloCard` bertumpuk/hancur. Skeleton fallback juga memakai `sm:grid-cols-6`. | `PublicProfileView.tsx` L172, `profile/[id]/page.tsx` L214 |
| Mobile 360 / 390 | **SEDANG** | Parent flex identitas tidak memiliki `min-w-0` (nama panjang tanpa spasi bisa gagal `truncate`), `profileBio` belum memakai `break-words`, link kembali & tombol `"Atur Showcase"` (`42 px`) / `"Muat Ulang"` (`38 px`) belum 44 px. | `PublicProfileView.tsx` L63-L106, `profile/[id]/page.tsx` L157-L177 |

### J. Rute `/missions` — `missions/page.tsx` & `MissionsView.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **RINGAN** | Tautan `"Lanjut summon di Gacha →"` belum memiliki tinggi ketuk 44 px; tombol klaim & badge status `42 px` (seragamkan ke `44 px` dan `w-full sm:w-auto`); `h1` `text-3xl` & `Muat Ulang` `38 px`. | `MissionsView.tsx` L208-L364, `missions/page.tsx` L110-L130 |

### K. Rute `/login` & `/privacy` — `(auth)/login/page.tsx`, `LoginCard.tsx`, `privacy/page.tsx`
| Breakpoint | Keparahan | Temuan Spesifik | Lokasi |
| --- | --- | --- | --- |
| Mobile 360 / 390 | **RINGAN** | `/login`: Kartu login sendiri sudah rapi dan `min-h-[48px]`; masalah overflow hanya berasal dari `Navbar` (diperbaiki di Langkah 1). | `LoginCard.tsx` L115-L180 |
| Mobile 360 / 390 | **RINGAN** | `/privacy`: Tautan `"Kembali ke Beranda"` belum `min-h-[44px]`; ikon `ShieldCheck` (`h-11 w-11`) tidak memiliki `shrink-0`; padding atas `py-12` dapat diringkas menjadi `py-6 sm:py-12`. | `privacy/page.tsx` L13-L38 |

---

## 3. Keputusan yang Masih Membutuhkan Master

Mohon Master memilih/menyetujui 3 keputusan desain berikut sebelum Executor mulai bekerja:

1. **Navigasi Navbar di Tablet `768px` (`md`):**
   - **Opsi A (Rekomendasi):** Tampilkan 6 tautan navigasi horizontal mulai `lg` (`1024px+`), sedangkan Tablet `768px` menggunakan drawer hamburger (sama seperti mobile). Menjamin nol overflow bahkan saat user login dengan seluruh badge aktif.
   - **Opsi B:** Paksa 6 tautan tampil di `768px` dalam mode ikon-only (tanpa teks label) dan sembunyikan badge bonus di navbar tablet.
2. **Kepadatan Header Mobile (`360px`–`390px`) Saat User Login:**
   - **Opsi A (Rekomendasi):** Di `< sm` (`< 640px`), tampilkan ikon logo (tanpa teks `"AnimeCard Gacha"` di bar atas; nama aplikasi tampil di dalam drawer) + badge kuota harian + tombol mute + tombol hamburger, dan pindahkan tombol `"Keluar"` ke dalam drawer mobile (tetap ada di bar atas pada `sm+`). Sangat lega dan nyaman diketuk di 360 px.
   - **Opsi B:** Sembunyikan teks `"AnimeCard Gacha"` di `< sm`, tetapi pertahankan tombol ikon `"Keluar"` di bar atas mobile (lebih padat: 4 elemen di sisi kanan).
3. **Lebar Maksimum Container di Layar Lebar `1920px`:**
   - **Opsi A (Rekomendasi):** Pertahankan `max-w-6xl` (`1152px`) terpusat di seluruh rute agar konsisten, nyaman dibaca, dan perubahan tetap minimal.
   - **Opsi B:** Perlebar container menjadi `max-w-7xl` (`1280px`) khusus pada rute grid kartu (`/inventory`, `/pull/[token]`) di viewport `2xl` (`1536px+`).

---

## 4. Rencana Eksekusi Atomik (Maksimal 1–3 File per Langkah)

### Langkah 1 — Perbaikan Overflow Navbar & Target Ketuk Footer
- **File target (2):** `src/components/ui/Navbar.tsx`, `src/app/layout.tsx`
- **Spesifikasi perubahan:**
  - `src/components/ui/Navbar.tsx`:
    - Terapkan Keputusan #1 (pindahkan nav desktop dari `md:flex` ke `lg:flex`, tombol hamburger dari `md:hidden` ke `lg:hidden`, drawer dari `md:hidden` ke `lg:hidden`, pill bonus dari `md:flex` ke `lg:flex`).
    - Terapkan Keputusan #2 (pada `<Link href="/">`, hilangkan `shrink-0` / sembunyikan teks `"AnimeCard Gacha"` di `< sm` agar tidak pernah mendorong sisi kanan di 360/390 px; pindahkan tombol `Keluar` ke dalam drawer pada `< sm` bila Opsi A dipilih, atau beri `min-w-[44px]` bila Opsi B dipilih).
    - Pastikan semua tombol interaktif di header & drawer memiliki `min-h-[44px]` di `< lg`.
  - `src/app/layout.tsx`:
    - Naikkan seluruh tautan footer dari `min-h-[36px]` menjadi `min-h-[44px] md:min-h-[36px]` dan tambah `gap-y-0.5` agar rapi di mobile.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/` (tamu & login bila tersedia): `scrollWidth <= innerWidth` di `360×800`, `390×844`, `768×1024`, `1280×800`; klik `[data-testid="mobile-menu-toggle"]` di 390 px dan 768 px membuka drawer tanpa menutupi/memotong item.

### Langkah 2 — Responsivitas Beranda (`/`)
- **File target (1):** `src/app/page.tsx`
- **Spesifikasi perubahan:**
  - Sesuaikan `h1` hero menjadi `text-3xl sm:text-5xl`.
  - Ubah container pratinjau banner hero menjadi `p-4 sm:p-6`, dan tata letak isi kartu pratinjau menjadi `flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5` dengan `min-w-0 flex-1` pada wrapper teks sehingga daftar seri tidak pernah terjepit di 360/390 px.
  - Tambah `max-w-full` pada badge `EVENT TERBATAS`, ringkas padding kartu event (`p-3 sm:p-4`, poster `w-24 sm:w-36 md:w-40`) dan grid permanen (`gap-3 sm:gap-4`, `p-3 sm:p-3.5`).
  - Naikkan tautan `"Pilih banner & summon"`, `"Buka Halaman Gacha"`, dan `"Summon di banner ini"` ke `min-h-[44px] sm:min-h-[36px]`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/` di `360×800`, `390×844`, `768×1024`, `1280×800`: nol overflow horizontal, tidak ada teks seri yang terjepit, semua CTA memiliki tinggi ≥ 44 px di mobile.

### Langkah 3 — Responsivitas Halaman Gacha (`BannerView` & Modal Drop Rate)
- **File target (1):** `src/components/gacha/BannerView.tsx`
- **Spesifikasi perubahan:**
  - Tambah `overflow-hidden` pada container main banner showcase agar glow blur `-inset-3` pada featured `HoloCard` tidak dapat memicu overflow horizontal.
  - Pastikan badge `EVENT TERBATAS` pada tab banner memiliki `max-w-full truncate` agar tidak melebarkan kartu tab.
  - Tambah `snap-x` pada strip horizontal mini kartu rate-up.
  - Naikkan target ketuk di mobile menjadi `min-h-[44px] sm:min-h-[38px]` untuk tombol `Muat Ulang` (saat `dbOffline`), tombol `Detail Drop Rate`, input pencarian modal drop rate (ubah ke `text-base sm:text-xs` atau `text-sm` agar tidak memicu auto-zoom iOS), dan `<summary>` grup rarity (`min-h-[44px]`).
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/gacha` di `390×844`, `768×1024`, `1280×800`: nol overflow horizontal, rail tab banner dapat digeser halus, modal Drop Rate terbuka dan seluruh tombol/input mudah diakses tanpa overflow.

### Langkah 4 — Perbaikan Scroll & Layout Overlay Summon (v5), Modal Preview & Kartu Holo
- **File target (3):** `src/components/gacha/SummonAnimation.tsx`, `src/components/gacha/CardPreviewModal.tsx`, `src/components/gacha/HoloCard.tsx`
- **Spesifikasi perubahan:**
  - `src/components/gacha/SummonAnimation.tsx`:
    - Ganti `justify-center` pada backdrop overlay utama menjadi `justify-start` dengan `my-auto` + `pt-16 pb-8` pada setiap stage (`aura`, `reveal`, `summary`) agar konten panjang (10 kartu + tombol + panel tautan aktif) dapat di-scroll penuh dari puncak sampai dasar tanpa terpotong dan tanpa tertimpa tombol `Lewati`/`Tutup`.
    - Pada fase `aura` & `reveal`, tambahkan `overflow-x-clip` pada wrapper stage dan pastikan radius orbit/partikel tidak melampaui lebar 360 px sambil tetap menghormati `prefersReducedMotion`.
    - Pada grid summary 10 kartu, ubah `md:grid-cols-5` menjadi `sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5` agar kartu di Tablet 768 px tetap lega dan terbaca.
    - Rapikan kelompok tombol aksi summary (`Unduh Gambar`, `Bagikan Tautan`, `Kembali ke Banner`): di mobile `< sm`, buat grid/stack rapi (`w-full sm:w-auto`), dan naikkan tombol `Buka` & `Cabut` pada `active-share-link-box` menjadi `min-h-[44px] flex-1 justify-center sm:min-h-[38px] sm:flex-initial`.
  - `src/components/gacha/CardPreviewModal.tsx`:
    - Ganti `justify-center` pada backdrop modal menjadi `justify-start` dengan `my-auto` pada dialog body agar bagian atas kartu tidak pernah terpotong pada viewport pendek; sesuaikan ukuran kartu menjadi `w-[min(78vw,320px)]` dan rapikan spacing tombol aksi.
  - `src/components/gacha/HoloCard.tsx`:
    - Pada sisi belakang kartu (`flippable`), tambahkan `min-h-0 flex-1 overflow-y-auto` pada blok detail tengah agar deskripsi panjang tidak mendorong footer petunjuk balik keluar batas kartu.
    - Perkecil inset badge atas pada mobile (`inset-x-2 top-2 sm:inset-x-2.5 sm:top-2.5`) agar kombinasi badge `UR`/`Rate Up`/`DUPLIKAT`/`xN` tetap lega di 360 px.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright di `390×844`, `768×1024`, `1280×800`: buka `CardPreviewModal` (cek kartu tidak terpotong, balik kartu berfungsi, semua tombol klikable); bila akun uji tersedia, uji `SummonAnimation` (aura, reveal, summary 10-pull, tombol Unduh Gambar, panel share link) termasuk dengan `reducedMotion: "reduce"`.

### Langkah 5 — Responsivitas Inventaris & Pencarian Kartu (v5)
- **File target (2):** `src/app/inventory/page.tsx`, `src/components/gacha/InventoryGrid.tsx`
- **Spesifikasi perubahan:**
  - `src/app/inventory/page.tsx`: Ubah `h1` menjadi `text-2xl sm:text-3xl` dan tombol `Muat Ulang` menjadi `min-h-[44px] sm:min-h-[38px]`.
  - `src/components/gacha/InventoryGrid.tsx`:
    - Tambah `flex-wrap gap-1.5` pada header progres katalog.
    - Pada panel Showcase: naikkan seluruh tombol & input bio ke `min-h-[44px] sm:min-h-[40px]`, buat tombol `Simpan Showcase` `w-full justify-center sm:w-auto`, dan perbesar area ketuk tombol lepas pin `X` pada chip kartu.
    - Pada input pencarian v5 (`inventory-search-input`): naikkan ke `min-h-[44px] text-base sm:min-h-[40px] sm:text-sm` dan perbesar tombol clear `X` ke `min-h-[44px] min-w-[44px] sm:h-8 sm:w-8`.
    - Ubah wrapper dropdown `Seri` dan `Urut` menjadi `grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3` dengan `min-w-0` dan `min-h-[44px] sm:min-h-[36px]` (serta tombol filter rarity `min-h-[44px] sm:min-h-[36px]`).
    - Pada grid kartu, gunakan `gap-2.5 sm:gap-4`, naikkan tombol `Pin` & `Detail` ke `min-h-[40px] sm:min-h-[36px]` dengan padding kompak agar label tidak terpotong di 360 px.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/inventory` (mode Koleksiku & Katalog + ketik di `inventory-search-input` + buka panel Showcase) di `360×800`, `390×844`, `768×1024`, `1280×800`: nol overflow, dropdown Seri/Urut lebar penuh di mobile, tombol clear dan filter ≥ 44 px.

### Langkah 6 — Responsivitas Halaman Wiki Karakter (`/cards/[id]`, v5)
- **File target (2):** `src/app/cards/[id]/page.tsx`, `src/components/gacha/CardDetailView.tsx`
- **Spesifikasi perubahan:**
  - `src/app/cards/[id]/page.tsx`: Naikkan tautan `"Kembali ke Inventaris & Katalog"` dan tombol `"Muat Ulang"` ke `min-h-[44px] sm:min-h-[38px]`.
  - `src/components/gacha/CardDetailView.tsx`:
    - Sesuaikan padding hero menjadi `p-4 sm:p-8` dan naikkan tombol `"Balik Kartu"` serta `"Masuk ke Akun"` ke `min-h-[44px]`.
    - Tambah `flex-wrap` pada header `"Banner Aktif"` dan header `"Kartu Lain dari {card.series}"` beserta `min-h-[44px] sm:min-h-[36px]` pada tautan kanan.
    - Pada chip banner aktif, tambah `min-h-[44px] max-w-full flex-wrap` dan `min-w-0 break-words` pada judul banner agar judul panjang + badge tidak memicu overflow di 360 px.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/cards/card-frieren-ur` (atau sampel kartu seri panjang) di `360×800`, `390×844`, `768×1024`, `1280×800`: nol overflow, kartu 3D dapat dibalik, chip banner dan header kartu terkait tidak bertumpuk.

### Langkah 7 — Responsivitas Halaman Tautan Publik Pull (`/pull/[token]`, v5)
- **File target (2):** `src/app/pull/[token]/page.tsx`, `src/components/gacha/SharedPullView.tsx`
- **Spesifikasi perubahan:**
  - `src/app/pull/[token]/page.tsx`: Naikkan tautan kembali dan `"Muat Ulang"` ke `min-h-[44px] sm:min-h-[38px]`; selaraskan skeleton fallback grid menjadi `grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5`.
  - `src/components/gacha/SharedPullView.tsx`:
    - Sesuaikan padding header menjadi `p-4 sm:p-7` dan tambah `break-words` pada `h1`.
    - Buat tombol `"Salin Tautan"` dan `"Coba Summon di AnimeCard Gacha"` `w-full justify-center sm:w-auto` di mobile.
    - Naikkan tombol kontrol pemilik (`Cabut Tautan`, `Ya, Cabut`, `Batal`) ke `min-h-[44px] sm:min-h-[38px]`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/pull/[token]` (token valid & token tidak valid) di `360×800`, `390×844`, `768×1024`, `1280×800`: nol overflow, tombol header simetris di mobile, grid kartu proporsional.

### Langkah 8 — Responsivitas Halaman Riwayat (`/history`)
- **File target (2):** `src/app/history/page.tsx`, `src/components/gacha/PullHistoryList.tsx`
- **Spesifikasi perubahan:**
  - `src/app/history/page.tsx`: Ubah `h1` menjadi `text-2xl sm:text-3xl` dan `"Muat Ulang"` menjadi `min-h-[44px] sm:min-h-[38px]`.
  - `src/components/gacha/PullHistoryList.tsx`:
    - Ubah grid distribusi rarity menjadi `grid-cols-2 gap-3 sm:grid-cols-4`.
    - Naikkan tombol filter rarity dan `<select>` banner ke `min-h-[44px] sm:min-h-[36px]`, serta tambah `min-w-0` pada `<label>` dan `min-w-0 flex-1` pada `<select>`.
    - Perbaiki pagination menjadi `flex flex-wrap items-center justify-between gap-2.5` dengan indikator `"Halaman X / Y"` diberi `order-first w-full text-center sm:order-none sm:w-auto` dan tombol Sebelumnya/Berikutnya `flex-1 justify-center sm:flex-initial`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/history` di `360×800`, `390×844`, `768×1024`, `1280×800`: nol overflow pada filter banner panjang dan pagination.

### Langkah 9 — Responsivitas Halaman Peringkat (`/leaderboard`)
- **File target (2):** `src/app/leaderboard/page.tsx`, `src/components/gacha/LeaderboardTable.tsx`
- **Spesifikasi perubahan:**
  - `src/app/leaderboard/page.tsx`: Ubah `h1` menjadi `text-2xl sm:text-3xl` dan `"Muat Ulang"` menjadi `min-h-[44px] sm:min-h-[38px]`.
  - `src/components/gacha/LeaderboardTable.tsx`:
    - Pindahkan tabel 8 kolom dari `hidden md:block` menjadi `hidden overflow-x-auto lg:block` agar tidak pernah terpotong di Tablet 768 px.
    - Ubah daftar kartu dari `grid gap-2.5 md:hidden` menjadi `grid gap-2.5 sm:grid-cols-2 lg:hidden` agar Tablet 768 px tampil 2 kolom rapi dan lega.
    - Naikkan link `"Atur Profil Publik →"` dan `"Showcase"` di podium ke `min-h-[44px] sm:min-h-[36px]`, serta buat tombol CTA footer `w-full justify-center sm:w-auto` di mobile.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/leaderboard` di `360×800`, `390×844`, `768×1024`, `1280×800`: tidak ada kolom tabel terpotong di 768 px, podium dan daftar kolektor nol overflow.

### Langkah 10 — Responsivitas Halaman Profil Publik (`/profile/[id]`)
- **File target (2):** `src/app/profile/[id]/page.tsx`, `src/components/gacha/PublicProfileView.tsx`
- **Spesifikasi perubahan:**
  - `src/app/profile/[id]/page.tsx`: Naikkan link `"Lihat Peringkat Kolektor"` dan `"Muat Ulang"` ke `min-h-[44px] sm:min-h-[38px]`; selaraskan skeleton grid showcase ke `grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6`.
  - `src/components/gacha/PublicProfileView.tsx`:
    - Sesuaikan padding kartu identitas ke `p-4 sm:p-8`, tambah `min-w-0` pada parent flex avatar+nama, dan tambah `break-words` pada `profileBio`.
    - Naikkan tombol `"Atur Showcase di Inventaris"` ke `min-h-[44px] w-full sm:w-auto`.
    - Ubah grid showcase dari `md:grid-cols-6` menjadi `grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-6` agar Tablet 768 px menampilkan 3 kolom × 2 baris yang proporsional.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/profile/[id]` di `360×800`, `390×844`, `768×1024`, `1280×800`: kartu showcase di 768 px tampil 3 kolom rapi tanpa teks bertumpuk.

### Langkah 11 — Responsivitas Halaman Misi (`/missions`) & Privasi (`/privacy`)
- **File target (3):** `src/app/missions/page.tsx`, `src/components/gacha/MissionsView.tsx`, `src/app/privacy/page.tsx`
- **Spesifikasi perubahan:**
  - `src/app/missions/page.tsx`: Ubah `h1` menjadi `text-2xl sm:text-3xl` dan `"Muat Ulang"` menjadi `min-h-[44px] sm:min-h-[38px]`.
  - `src/components/gacha/MissionsView.tsx`: Naikkan link `"Lanjut summon di Gacha →"` ke `min-h-[44px] sm:min-h-[28px]`, seragamkan tombol klaim & badge status ke `min-h-[44px] w-full justify-center sm:w-auto`.
  - `src/app/privacy/page.tsx`: Ubah padding `<main>` ke `py-6 sm:py-12` + `overflow-x-clip`, naikkan tautan `"Kembali ke Beranda"` ke `min-h-[44px]`, dan tambah `shrink-0` pada ikon `ShieldCheck`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` & `npm run lint` exit `0`.
  - Playwright pada `/missions` dan `/privacy` di `360×800`, `390×844`, `768×1024`, `1280×800`: nol overflow dan semua target ketuk mobile ≥ 44 px.

### Langkah 12 — Gate Verifikasi Akhir Lokal (Playwright Lintas Rute × Breakpoint)
- **File target (0):** hanya verifikasi & laporan bukti ke Master.
- **Spesifikasi verifikasi:**
  1. `npx tsc --noEmit` (exit `0`)
  2. `npm run lint` (exit `0`)
  3. `npm run build` (exit `0`)
  4. Jalankan server produksi lokal (`npm run start`) dan eksekusi skrip Playwright untuk seluruh 11 rute (`/`, `/gacha`, `/inventory`, `/history`, `/leaderboard`, `/missions`, `/login`, `/privacy`, `/profile/[id]`, `/cards/[id]`, `/pull/[token]`) pada 5 viewport:
     - Mobile kecil: `360×800`
     - Mobile standar: `390×844`
     - Tablet: `768×1024`
     - Desktop: `1280×800`
     - Lebar: `1920×1080`
  5. Pemeriksaan otomatis & visual (screenshot) wajib:
     - `document.documentElement.scrollWidth <= window.innerWidth` di **semua** rute × breakpoint (nol overflow horizontal).
     - Drawer hamburger mobile/tablet, Modal Drop Rate, `CardPreviewModal`, dan `SummonAnimation` (aura, reveal, summary 10-pull, tombol Unduh Gambar, panel share link) terbuka, bisa di-scroll penuh, dan seluruh tombol dapat diklik.
     - Pemeriksaan `emulateMedia({ reducedMotion: "reduce" })` pada `/gacha` dan `SummonAnimation` tanpa layout shift atau scrollbar liar.
     - Tidak ada console error maupun hydration mismatch.
  6. **BERHENTI dan laporkan seluruh hasil verifikasi + screenshot ke Master** — push ke GitHub dan deploy Vercel hanya dilakukan setelah Master menyetujui.

---

## Ringkasan Deliverable Planner

1. **File yang ditulis atau diubah:** Tidak ada (sesi Planner read-only; rencana lengkap `PLAN-responsif.md` disajikan di atas untuk disimpan).
2. **Build:** Tidak di-build (tidak ada modifikasi kode pada fase perencanaan).
3. **Pemeriksaan yang dijalankan:** Audit statis penuh terhadap 11 rute, `layout.tsx`, `globals.css`, `Navbar.tsx`, 13 komponen gacha/UI, `next.config.ts`, dan panduan `node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md`.
4. **Perilaku pada target nyata:** Belum terverifikasi secara visual di browser pada sesi Planner (menunggu persetujuan Master dan eksekusi + uji Playwright oleh Executor).
