# Rencana Implementasi v2 — Redesign Sistem Gacha, Koleksi Duplikat, Pity, Roster & Aset HD

Disusun oleh Ai Hayasaka (Software Architect / Planner), berdasarkan brief
Master (`REDESIGN-v2.md`) dan audit repositori `gacha-kartu-anime`
(Next.js 16.5.0, React 19.3.1, Prisma 6.19.3, Better Auth 1.7.30, Tailwind v4,
Motion).

Status persetujuan Master: **BELUM — menunggu persetujuan atau revisi Master
atas angka-angka desain dan daftar roster di bawah sebelum eksekusi.**

Aturan keras Executor (Eiai Nano):
- Patuhi daftar file, nama fungsi, kontrak input/output, dan arsitektur dalam
  rencana ini.
- Jangan menambah library eksternal baru tanpa revisi rencana.
- Patuhi `AGENTS.md` proyek ini (Next.js 16.5 dengan `cacheComponents: true`
  dan `partialPrefetching: true` — JANGAN menambah `export const dynamic` atau
  `export const runtime`; komponen pembaca sesi/DB wajib tetap di dalam
  `<Suspense>`).
- Setelah setiap perubahan kode, wajib jalankan linter (`npm run lint`) dan
  typecheck (`npx tsc --noEmit`) via terminal.
- Jika error berulang 3 kali pada langkah yang sama, HENTIKAN eksekusi dan
  laporkan log error + analisis penyebab agar Planner merevisi rencana.
- Laporan selesai wajib memuat: Status (`BERHASIL` / `BUTUH REVISI RENCANA`),
  File yang Dimodifikasi, dan Bukti Verifikasi (ringkasan output terminal).

---

## Ringkasan Arsitektur

Redesign v2 mengubah ekonomi permainan dari mata uang koin menjadi sistem
**limit harian 100 pull/hari + konversi duplikat menjadi bonus pull**,
meningkatkan tantangan **pity & drop rate**, memperbesar **roster menjadi
40 karakter across 8 seri** dalam **3 banner aktif**, serta mengganti seluruh
aset kartu lama dengan **gambar HD terverifikasi** dari internet.

### 1. Penghapusan Koin & Sistem Limit Harian (100 Pull/Hari)
- Seluruh mata uang koin (`User.coins`, `User.lastDailyAt`,
  `Banner.costPerPull`, Server Action `claimDaily` di `src/actions/reward.ts`)
  **dihapus total**.
- Diganti dengan kuota harian **`DAILY_PULL_LIMIT = 100` pull per hari** pada
  model `User`:
  - `dailyPullDate: String?` — kunci tanggal kalender format `YYYY-MM-DD`
    dalam zona waktu **WIB (`Asia/Jakarta`, UTC+7)**.
  - `dailyPullsUsed: Int @default(0)` — jumlah kuota harian yang sudah dipakai
    pada tanggal `dailyPullDate`.
  - `bonusPulls: Int @default(0)` — pull tambahan hasil konversi kartu duplikat.
  - `dupePoints: Int @default(0)` — akumulasi poin pecahan dari kartu duplikat
    (tiap `100` poin otomatis dikonversi menjadi `+1` `bonusPulls`).
- **Mekanisme Reset (Lazy Reset 00:00 WIB):** Tidak memerlukan cron job.
  Setiap kali server membaca status user atau mengeksekusi `pullGacha`, server
  membandingkan `user.dailyPullDate` dengan tanggal WIB saat ini. Jika berbeda
  (atau `null`), `dailyPullsUsed` dianggap `0` dan diperbarui atomik di dalam
  transaksi DB.
- **Aturan Hangus vs Menumpuk:**
  - Sisa kuota harian (`100 - dailyPullsUsed`) **HANGUS** saat pergantian hari
    pukul 00:00 WIB (tidak menumpuk).
  - `bonusPulls` dan `dupePoints` hasil konversi duplikat **PERSISTEN
    (menumpuk lintas hari)** agar hasil gacha pemain tidak pernah hilang saat
    ganti hari.
- **Urutan Konsumsi Saat Pull:** Sistem selalu memakai **sisa kuota harian
  terlebih dahulu**, lalu jika masih kurang mengambil sisanya dari
  `bonusPulls`. Total pull yang tersedia adalah `dailyRemaining + bonusPulls`.
  Jika total tersedia `< count`, pull ditolak dengan kode
  `DAILY_LIMIT_EXCEEDED`.

### 2. Sistem Koleksi & Konversi Duplikat Menjadi Limit
- **Aturan Kepemilikan (`UserCard`):**
  - Saat kartu ditarik pertama kali (belum ada di `UserCard` user), kartu
    dicatat sebagai koleksi baru (`isNew = true`, `isDuplicate = false`,
    `quantity = 1`, `convertedPoints = 0`).
  - Saat kartu yang sudah dimiliki ditarik lagi (termasuk duplikat kedua dst.
    dalam batch 10-pull yang sama), kartu otomatis ditandai sebagai duplikat
    (`isDuplicate = true`), langsung dikonversi menjadi poin/bonus pull di
    dalam transaksi yang sama, dan `UserCard.quantity` tetap dinaikkan (`+1`)
    sebagai catatan histori total perolehan koleksi (mempertahankan
    kompatibilitas penuh dengan data `UserCard` lama di DB produksi).
  - Kartu duplikat lama sebelum v2 tidak dikonversi retroaktif.
- **Nilai Konversi per Rarity (`100 poin = 1 Bonus Pull`):**
  - **R duplikat:** `+20 poin` (setara `0,2` pull; 5 duplikat R = `+1` bonus pull)
  - **SR duplikat:** `+100 poin` (`+1` bonus pull langsung)
  - **SSR duplikat:** `+500 poin` (`+5` bonus pull langsung)
  - **UR duplikat:** `+1.500 poin` (`+15` bonus pull langsung)
- **Alasan Keseimbangan Matematis (Anti-Infinite-Loop):**
  - Bila duplikat R langsung memberi `+1` pull, ekspektasi pengembalian akan
    `> 1,0` saat koleksi penuh sehingga limit tidak pernah habis (infinite
    pull). Dengan skema poin di atas dan rate baru v2, ekspektasi pengembalian
    maksimum saat koleksi 100% penuh adalah **~0,50 pull per pull**
    (`0,8515×0,2 + 0,125×1 + 0,015×5 + 0,0085×15 ≈ 0,498`).
  - Artinya pemain dengan koleksi hampir penuh bisa memutar 100 pull harian
    menjadi ~150–195 pull efektif per hari (terasa memuaskan dan progresif),
    namun tetap konvergen dan terkendali.

### 3. Sistem Pity & Drop Rate Lebih Susah
Dengan kuota 100 pull/hari (+ bonus duplikat), hard pity 90 di v1 membuat UR
terlalu mudah didapat setiap hari. Angka baru v2:
- **Base Drop Rate v2 (total 100,0%):**
  - **UR:** `0,3%` (turun dari `0,6%`)
  - **SSR:** `1,5%` (turun dari `2,4%`)
  - **SR:** `8,2%` (turun dari `12,0%`)
  - **R:** `90,0%` (naik dari `85,0%`)
- **Ambang Pity UR v2:**
  - **Soft Pity:** mulai **pull ke-120** (naik dari 74), peluang UR meningkat
    linear selama 31 langkah menuju pull ke-150.
  - **Hard Pity:** **pull ke-150** (naik dari 90), dijamin 100% UR lalu
    `pityCount` reset ke 0.
  - **Sistem 50/50 Rate Up:** dipertahankan (maksimum 300 pull di skenario
    terburuk untuk menjamin UR Rate Up, setara ~2–3 hari aktif).
  - **Garansi 10-Pull:** tetap minimal 1 kartu SR atau lebih tinggi per 10x pull.
- **Data `PityTracker` Lama:** dipertahankan tanpa reset agar adil bagi user
  yang sudah pernah melakukan pull di produksi.

### 4. Ekspansi Roster (40 Kartu, 8 Seri) & Multi-Banner (3 Banner Aktif)
- **Target Roster v2:** **40 kartu** (12 kartu v1 dipertahankan ID-nya +
  **28 kartu baru**) dari **8 seri anime populer**:
  - **UR (6 kartu):**
    1. Frieren *(Frieren: Beyond Journey's End)* [lama — `card-frieren-ur`]
    2. Satoru Gojo *(Jujutsu Kaisen)* [lama — `card-gojo-ur`]
    3. Ryomen Sukuna *(Jujutsu Kaisen)* [baru — `card-sukuna-ur`]
    4. Levi Ackerman *(Attack on Titan)* [baru — `card-levi-ur`]
    5. Tanjiro Kamado *(Demon Slayer)* [baru — `card-tanjiro-ur`]
    6. Monkey D. Luffy *(One Piece)* [baru — `card-luffy-ur`]
  - **SSR (10 kartu):**
    1. Sung Jinwoo *(Solo Leveling)* [lama — `card-jinwoo-ssr`]
    2. Fern *(Frieren: Beyond Journey's End)* [lama — `card-fern-ssr`]
    3. Makima *(Chainsaw Man)* [lama — `card-makima-ssr`]
    4. Himmel *(Frieren: Beyond Journey's End)* [baru — `card-himmel-ssr`]
    5. Yuta Okkotsu *(Jujutsu Kaisen)* [baru — `card-yuta-ssr`]
    6. Mikasa Ackerman *(Attack on Titan)* [baru — `card-mikasa-ssr`]
    7. Kyojuro Rengoku *(Demon Slayer)* [baru — `card-rengoku-ssr`]
    8. Roronoa Zoro *(One Piece)* [baru — `card-zoro-ssr`]
    9. Yor Forger *(Spy x Family)* [baru — `card-yor-ssr`]
    10. Igris *(Solo Leveling)* [baru — `card-igris-ssr`]
  - **SR (12 kartu):**
    1. Stark *(Frieren: Beyond Journey's End)* [lama — `card-stark-sr`]
    2. Megumi Fushiguro *(Jujutsu Kaisen)* [lama — `card-megumi-sr`]
    3. Cha Hae-In *(Solo Leveling)* [lama — `card-haein-sr`]
    4. Power *(Chainsaw Man)* [lama — `card-power-sr`]
    5. Nobara Kugisaki *(Jujutsu Kaisen)* [baru — `card-nobara-sr`]
    6. Aki Hayakawa *(Chainsaw Man)* [baru — `card-aki-sr`]
    7. Eren Yeager *(Attack on Titan)* [baru — `card-eren-sr`]
    8. Nezuko Kamado *(Demon Slayer)* [baru — `card-nezuko-sr`]
    9. Zenitsu Agatsuma *(Demon Slayer)* [baru — `card-zenitsu-sr`]
    10. Nami *(One Piece)* [baru — `card-nami-sr`]
    11. Loid Forger *(Spy x Family)* [baru — `card-loid-sr`]
    12. Serie *(Frieren: Beyond Journey's End)* [baru — `card-serie-sr`]
  - **R (12 kartu):**
    1. Yuji Itadori *(Jujutsu Kaisen)* [lama — `card-yuji-r`]
    2. Denji *(Chainsaw Man)* [lama — `card-denji-r`]
    3. Yoo Jinho *(Solo Leveling)* [lama — `card-jinho-r`]
    4. Eisen *(Frieren: Beyond Journey's End)* [baru — `card-eisen-r`]
    5. Heiter *(Frieren: Beyond Journey's End)* [baru — `card-heiter-r`]
    6. Armin Arlert *(Attack on Titan)* [baru — `card-armin-r`]
    7. Inosuke Hashibira *(Demon Slayer)* [baru — `card-inosuke-r`]
    8. Sanji *(One Piece)* [baru — `card-sanji-r`]
    9. Tony Tony Chopper *(One Piece)* [baru — `card-chopper-r`]
    10. Anya Forger *(Spy x Family)* [baru — `card-anya-r`]
    11. Kobeni Higashiyama *(Chainsaw Man)* [baru — `card-kobeni-r`]
    12. Go Gunhee *(Solo Leveling)* [baru — `card-gunhee-r`]
- **Strategi Banner (3 Banner Aktif):**
  - Model `PityTracker` sudah memiliki `@@unique([userId, bannerId])`, sehingga
    multi-banner didukung native tanpa perubahan relasi.
  - Seluruh 3 banner memuat pool lengkap 40 kartu, namun masing-masing punya
    UR Rate Up berbeda:
    1. `banner-beyond-journeys-end` (lama, dipertahankan ID-nya): *Beyond
       Journey's End — Frieren Rate Up* (Rate Up: Frieren).
    2. `banner-cursed-domain` (baru): *Cursed Domain — Gojo & Sukuna Rate Up*
       (Rate Up: Satoru Gojo, Ryomen Sukuna).
    3. `banner-grand-legends` (baru): *Grand Legends — Luffy, Levi & Tanjiro
       Rate Up* (Rate Up: Monkey D. Luffy, Levi Ackerman, Tanjiro Kamado).
  - Halaman `/gacha` menyediakan tab pemilih banner dan menampilkan status
    pity + 50/50 per banner secara terpisah.

### 5. Aset Gambar HD dari Internet & Penggantian Gambar Lama
- Seluruh 13 file lama (10 di antaranya hanya `225×350` dari thumbnail MAL)
  **diganti** dengan versi HD, ditambah 28 gambar karakter baru + 2 visual
  banner baru (total **43 file** di `public/cards/`).
- **Dilarang keras** membuat/meng-generate gambar dengan AI.
- **Hirarki Sumber & Fallback per Kartu:**
  1. **Pinterest (`i.pinimg.com/originals/` atau `/736x/`):** prioritas utama
     untuk portrait HD (`>= 736px`), umumnya dapat diunduh langsung tanpa
     blokir Referer.
  2. **AniList CDN (`s4.anilist.co/file/anilistcdn/character/large/`):**
     portrait resmi bersih tanpa proteksi hotlink, sangat andal sebagai sumber
     utama/fallback kedua.
  3. **Wiki Fandom (`static.wikia.nocookie.net` tanpa parameter scale-down) /
     Safebooru / Zerochan:** untuk official key visual / karakter resolusi
     tinggi yang SFW.
  4. **Pixiv (`i.pximg.net`):** hanya bila sumber 1–3 tidak memadai; WAJIB
     menyertakan header `Referer: https://www.pixiv.net/` saat mengunduh.
     Jika diblokir (HTTP 403/429 atau anti-bot/CAPTCHA), JANGAN mengakali —
     langsung fallback ke sumber lain.
  5. **MyAnimeList CDN versi large:** fallback terakhir hanya bila memenuhi
     ambang resolusi minimum.
- **Kriteria Verifikasi Gambar:**
  - Format valid JPEG/WebP/PNG (dicek via magic bytes/PIL, bukan HTML error).
  - Resolusi minimum kartu: **lebar ≥ 500 px dan tinggi ≥ 700 px** (ideal
    `≥ 700×1050`, orientasi potret mendekati `2:3` atau `3:4`). Resolusi
    minimum banner: **lebar ≥ 800 px**.
  - Ukuran file: **50 KB – 1,5 MB** (bila sumber asli > 1,5 MB, optimalkan
    lokal ke JPEG/WebP quality ~88 tanpa menurunkan resolusi di bawah syarat).
  - SFW, terverifikasi benar karakter yang dimaksud, dan seluruh URL sumber +
    pemegang hak cipta dicatat di `assets-downloads/ASSETS.md`.

### 6. Catatan Kompatibilitas Next.js 16.5 (`cacheComponents: true`)
- Proyek mengaktifkan `cacheComponents: true` dan `partialPrefetching: true`
  di `next.config.ts`.
- Semua pembacaan sesi (`getServerSession`) dan query DB per-request pada
  `/`, `/gacha`, `/inventory` wajib tetap berada di dalam `<Suspense>`.
- Karena `cacheComponents: true` memakai React `<Activity>` untuk menahan
  komponen klien tetap mounted (`"hidden"`) saat navigasi, state klien di
  `BannerView.tsx` (limit harian, bonus pull, pity per banner, modal) harus
  disinkronkan dengan props server terbaru agar tidak menampilkan angka basi
  setelah navigasi atau pergantian hari 00:00 WIB.

### 7. Redesign Visual Kartu & Preview Layar Sentuh Mobile
- **Tanpa Library Eksternal Baru:** Seluruh peningkatan visual, efek
  holografik, dan interaksi sentuh dibangun murni menggunakan Tailwind v4,
  CSS keyframes/utilitas ringan di `src/app/globals.css`, dan `motion/react`
  yang sudah terpasang.
- **Sistem Varian Tampilan (`HoloCard`):**
  - Mendukung prop `variant?: "grid" | "reveal" | "preview"` agar tata letak
    dan kepadatan informasi optimal di setiap konteks (grid 2-kolom HP,
    cutscene reveal, maupun preview detail layar penuh).
  - **Diferensiasi Visual & Frame per Rarity:**
    - **R:** bingkai biru-baja bersih dengan inner hairline border dan badge
      metalik dingin.
    - **SR:** bingkai ungu kristal dengan aksen sudut (corner bevel) dan kilau
      diagonal halus.
    - **SSR:** bingkai emas berlapis (outer glow + inner gold rim), tier
      bintang/aksen header, serta efek foil holografik 3D & glare radial
      reaktif.
    - **UR:** bingkai prismatik/iridescent beranimasi ringan (CSS gradient
      shift/shimmer), ornamen crest sudut, multi-layer foil holo + specular
      highlight, dan aura kartu berintensitas tinggi.
  - **Layout, Scrim & Tipografi:**
    - Scrim gradasi bawah berlapis untuk menjamin kontras teks pada seluruh 40
      gambar HD; hierarki tipografi tegas (nama karakter, pill seri anime,
      badge rarity & status `BARU` / `DUPLIKAT` / `xN` yang tidak saling
      bertumpuk).
    - Pada varian `grid` (inventaris & ringkasan 10-pull), deskripsi panjang
      disembunyikan agar artwork HD tetap dominan dan teks tidak sesak di
      layar sempit; deskripsi lengkap ditampilkan di sisi belakang kartu
      (*flip*) dan di `CardPreviewModal`.
- **Kartu 2 Sisi (Front/Back Flip) & Modal Preview Mobile (`CardPreviewModal`):**
  - `HoloCard` mendukung pembalikan 3D 180° (`rotateY`) dengan
    `backface-visibility: hidden`: sisi depan menampilkan artwork HD +
    frame rarity + info ringkas; sisi belakang menampilkan panel detail
    koleksi (nama, seri, rarity, deskripsi lengkap, status `BARU`/`DUPLIKAT`
    atau jumlah `xN`, serta indikator interaksi).
  - Komponen baru `src/components/gacha/CardPreviewModal.tsx` terbuka saat
    pengguna mengetuk kartu di `InventoryGrid` maupun di fase `summary`
    `SummonAnimation`. Di viewport mobile 390px, ukuran kartu preview
    proporsional (`min(82vw, 340px)`, rasio 2:3) dengan tombol tutup & tombol
    eksplisit "Balik Kartu" berukuran sentuh minimal `44×44px`.
- **Interaksi Sentuh-Pertama (Touch-First, Bebas Mouse-Only):**
  - **Touch Drag untuk 3D Tilt & Kilau Holo:** pada mode interaktif
    (`preview` dan `reveal`), gunakan Pointer Events (`onPointerDown`,
    `onPointerMove`, `onPointerUp`, `onPointerCancel`) dengan
    `setPointerCapture` serta `touch-action: none` pada permukaan kartu
    sehingga menggeser jari memiringkan kartu (maks ±16° untuk sentuh, ±20°
    untuk mouse) dan menggeser posisi glare holografik tanpa memicu scroll
    halaman. Saat jari dilepas, kartu kembali halus ke netral via spring.
  - **Ketuk (Tap) untuk Flip:** pisahkan gestur *tap* vs *drag* menggunakan
    ambang perpindahan pointer (`< 8px` dan durasi `< 300ms` dianggap *tap*
    -> membalik kartu; perpindahan `≥ 8px` dianggap *drag* tilt -> tidak
    memicu flip tidak sengaja).
  - **Hilangkan Interaksi Khusus Mouse:** seluruh copywriting yang menyebut
    kursor/hover (seperti pesan di `SummonAnimation.tsx`) diganti instruksi
    universal (ketuk untuk preview/balik, geser untuk tilt 3D). Efek
    hover zoom dibatasi hanya pada perangkat pointer halus
    (`@media (hover: hover)`) agar tidak memicu *sticky hover* di layar
    sentuh.
- **Ringan di Perangkat Mobile:**
  - Di varian `grid`, listener tilt 3D dinonaktifkan agar scroll 40 kartu di
    HP tetap 60fps tanpa jank; tilt 3D penuh aktif di `CardPreviewModal` dan
    fase `reveal` tunggal.
  - Seluruh animasi kartu hanya memanipulasi properti GPU-composited
    (`transform`, `opacity`), tanpa `backdrop-filter` berlapis pada tiap item
    grid dan tanpa animasi `filter: blur()`, serta menghormati
    `prefers-reduced-motion: reduce`.

### 8. Publikasi OAuth Google ke Produksi (Operasional — Non-Kode)
- Saat ini aplikasi OAuth Google pada **Google Auth Platform** (Google Cloud
  Console) masih berada dalam mode **Testing (Pengujian)** sehingga hanya akun
  yang terdaftar pada daftar *Test Users* yang dapat masuk.
- Karena aplikasi hanya memakai *non-sensitive scopes* (`openid`, `email`,
  `profile`) dan tidak mengakses data sensitif/terbatas Google, publikasi ke
  status **In Production** dapat dilakukan langsung tanpa proses audit
  verifikasi aplikasi yang panjang.
- Langkah ini **murni operasional di konsol Google** oleh Master (tidak
  mengubah kode aplikasi maupun konfigurasi Better Auth): memverifikasi
  Authorized JavaScript Origins (`https://gacha-kartu-anime.vercel.app`) dan
  Authorized Redirect URIs
  (`https://gacha-kartu-anime.vercel.app/api/auth/callback/google`), lalu
  mengklik **Publish App** pada halaman **Google Auth Platform → Audience**
  agar seluruh pengguna Google dapat masuk secara terbuka.

### 9. Halaman Riwayat Pull (`/history`)
- Menampilkan data `PullHistory` yang sudah tersimpan di PostgreSQL (`id`,
  `userId`, `bannerId`, `cardId`, `rarity`, `createdAt`, beserta relasi `card`
  dan `banner`) tanpa menambah tabel database baru.
- Menambahkan indeks komposit `@@index([userId, createdAt])` pada model
  `PullHistory` di `prisma/schema.prisma` agar pembacaan riwayat terbaru per
  pengguna tetap cepat meskipun jumlah baris bertumbuh besar, tanpa mengubah
  data riwayat eksisting.
- Rute baru `src/app/history/page.tsx` wajib membungkus pembacaan sesi & query
  DB di dalam `<Suspense><HistoryContent /></Suspense>` (kompatibel dengan
  Next.js 16.5 `cacheComponents: true`) dan mengalihkan pengguna yang belum
  login ke `/login`.
- Fitur utama pada komponen klien `src/components/gacha/PullHistoryList.tsx`:
  - Daftar kronologis terbaru-dulu (`orderBy: { createdAt: "desc" }`) dengan
    paginasi server-side (`20` entri per halaman via query `?page=N`) agar
    tetap ringan di mobile.
  - Setiap entri menampilkan thumbnail kartu, nama karakter, seri anime, badge
    rarity (`UR`/`SSR`/`SR`/`R`), judul banner sumber, dan waktu pull dalam
    zona waktu **WIB (`Asia/Jakarta`)** (format ringkas Indonesia).
  - Filter berdasarkan **Rarity** (`Semua`, `UR`, `SSR`, `SR`, `R`) dan
    **Banner** (semua banner aktif), plus ringkasan statistik singkat (total
    pull tercatat dan jumlah perolehan UR/SSR).
  - Mengetuk entri riwayat membuka `CardPreviewModal` untuk melihat kartu
    secara penuh (termasuk tilt 3D, flip, dan tombol bagikan bila UR/SSR).
- Tautan navigasi **"Riwayat"** (`/history`) ditambahkan di `Navbar.tsx`, dan
  `pullGacha` memanggil `revalidatePath("/history")` setelah mutasi berhasil.

### 10. Tombol Bagikan Kartu UR & SSR (Web Share API + Salin Tautan)
- **Tanpa Library Eksternal Baru:** Memanfaatkan Web Share API standar
  (`navigator.share`) pada browser yang mendukung (terutama mobile iOS/Android)
  dengan fallback otomatis menyalin teks + tautan ke clipboard
  (`navigator.clipboard.writeText`) untuk desktop atau browser tanpa Web Share.
- Helper murni `src/lib/share-card.ts` menyusun payload bagikan (`title`,
  `text`, `url`) berisi rarity, nama karakter, seri anime, dan tautan publik ke
  halaman `/gacha` (`window.location.origin + "/gacha"`).
- **Eksklusif untuk `UR` dan `SSR`:** Tombol **"Bagikan"** hanya muncul ketika
  kartu memiliki rarity `UR` atau `SSR` agar UI kartu `R`/`SR` tetap bersih:
  1. Pada fase `reveal` di `SummonAnimation.tsx`.
  2. Pada `CardPreviewModal.tsx` (saat membuka kartu `UR`/`SSR` dari ringkasan
     summon, `/inventory`, maupun `/history`).
- Tombol berukuran sentuh minimal `44×44px`, menampilkan umpan balik ringkas
  ("Tersalin!" selama ~2 detik saat fallback clipboard), dan mengabaikan
  pembatalan dialog bagikan (`AbortError`) secara halus tanpa menampilkan error.

### 11. Sistem Streak Harian (Terintegrasi dengan Limit Harian WIB)
- **Definisi Hari Streak:**
  - Menggunakan kunci tanggal kalender **WIB (`Asia/Jakarta`, UTC+7)** format
    `YYYY-MM-DD` yang sama persis dengan sistem limit harian (`getWibDateKey`
    di `src/lib/daily-limit.ts`).
  - Streak dihitung dari **hari kalender WIB berturut-turut di mana user masuk
    dan melakukan minimal 1 pull gacha yang berhasil**.
  - Kredit streak hanya diberikan **sekali per hari WIB** tepat pada pull
    pertama hari tersebut di dalam transaksi `pullGacha`:
    - `lastStreakDate === todayWibKey`: sudah mendapat streak hari ini (tidak
      bertambah lagi).
    - `lastStreakDate === yesterdayWibKey`: streak berlanjut (`nextStreak =
      currentStreak + 1`).
    - `lastStreakDate === null` atau `< yesterdayWibKey`: streak terputus dan
      mulai kembali dari hari ke-1 (`nextStreak = 1`).
- **Angka Konkret Bonus Streak:**
  - Formula: **`min(streakDays * 2, 10)` bonus pull** pada pull pertama hari
    WIB tersebut:
    - Hari ke-1: **`+2` bonus pull**
    - Hari ke-2: **`+4` bonus pull**
    - Hari ke-3: **`+6` bonus pull**
    - Hari ke-4: **`+8` bonus pull**
    - Hari ke-5 dan seterusnya: **`+10` bonus pull/hari** (batas maksimal)
  - Konstanta di `src/lib/gacha-rates.ts`: `STREAK_BONUS_PER_DAY = 2` dan
    `STREAK_MAX_BONUS_PULLS = 10`.
  - Bonus streak langsung ditambahkan ke `User.bonusPulls` dalam transaksi
    `pullGacha` sehingga bersifat **persisten lintas hari** (menyatu dengan
    saldo `bonusPulls` dari konversi duplikat). Karena dibatasi maksimal `+10`
    pull/hari (+10% dari kuota harian 100 pull), keseimbangan ekonomi v2,
    konversi duplikat, dan target Hard Pity 150 tetap terjaga.
- **Field Model `User` & Integrasi Helper:**
  - Field baru pada model `User` di `prisma/schema.prisma`:
    - `currentStreak: Int @default(0)` — jumlah hari streak aktif saat ini.
    - `longestStreak: Int @default(0)` — rekor streak terpanjang user.
    - `lastStreakDate: String?` — kunci tanggal WIB (`YYYY-MM-DD`) terakhir
      kali streak tercatat.
  - Seluruh logika penanggalan dan evaluasi streak menyatu di
    `src/lib/daily-limit.ts` (`getPreviousWibDateKey`,
    `evaluateDailyStreakOnPull`, dan proyeksi status streak di dalam
    `computeDailyLimitState`).
- **Tampilan UI:**
  - `BannerView.tsx` menampilkan indikator **Streak Harian** pada panel kuota
    (jumlah hari streak aktif, status sudah/belum klaim hari ini, dan pratinjau
    bonus pull berikutnya) serta notifikasi singkat ketika pull pertama hari
    itu menganugerahkan bonus streak.
  - `Navbar.tsx` dapat menampilkan badge streak ringkas pada layar desktop
    (`md:` ke atas) agar header mobile `390px` tetap lega.

---

## Daftar File Terdampak

### Hapus
- `src/actions/reward.ts` — Hapus (Server Action `claimDaily` koin harian tidak
  lagi digunakan).

### Buat Baru
- `src/lib/daily-limit.ts` — Buat Baru (helper murni zona waktu WIB
  `Asia/Jakarta`, kalkulasi reset harian, urutan pemakaian kuota harian vs
  `bonusPulls`, kalkulasi konversi `dupePoints` -> `bonusPulls`, serta
  kalkulasi & evaluasi streak harian `getPreviousWibDateKey` dan
  `evaluateDailyStreakOnPull`).
- `src/lib/share-card.ts` — Buat Baru (helper murni penyusun payload bagikan
  kartu `UR`/`SSR` dan pemanggil Web Share API dengan fallback
  `navigator.clipboard.writeText`, tanpa library baru).
- `src/components/gacha/CardPreviewModal.tsx` — Buat Baru (modal preview kartu
  interaktif mobile-first dengan touch-drag 3D tilt, tap-to-flip, tombol
  eksplisit "Balik Kartu", tombol "Bagikan" khusus kartu `UR`/`SSR`, tombol
  tutup `≥ 44×44px`, dan informasi detail kartu).
- `src/components/gacha/PullHistoryList.tsx` — Buat Baru (komponen klien
  daftar riwayat pull dengan filter Rarity & Banner, paginasi, format waktu
  WIB, ringkasan statistik, dan integrasi `CardPreviewModal`).
- `src/app/history/page.tsx` — Buat Baru (halaman App Router `/history` di
  dalam `<Suspense>` yang membaca `PullHistory` user + filter/paginasi dan
  merender `Navbar` + `PullHistoryList`).
- `public/cards/<28-karakter-baru>.(jpg|webp)` — Buat Baru (28 file gambar
  karakter baru HD).
- `public/cards/banner-cursed-domain.(jpg|webp)` — Buat Baru (visual banner 2).
- `public/cards/banner-grand-legends.(jpg|webp)` — Buat Baru (visual banner 3).

### Modifikasi
- `prisma/schema.prisma` — Modifikasi (hapus `User.coins`, `User.lastDailyAt`,
  `Banner.costPerPull`; tambah `User.dailyPullDate`, `User.dailyPullsUsed`,
  `User.bonusPulls`, `User.dupePoints`, `User.currentStreak`,
  `User.longestStreak`, `User.lastStreakDate`; tambah indeks
  `@@index([userId, createdAt])` pada `PullHistory`).
- `prisma/seed.ts` — Modifikasi (idempotent upsert 3 banner aktif + 40 kartu +
  relasi `BannerCard`; hapus `costPerPull`).
- `src/lib/gacha-rates.ts` — Modifikasi (hapus `COST_PER_PULL`,
  `DAILY_REWARD_COINS`, `DAILY_COOLDOWN_MS`; ubah `GACHA_RATES`,
  `SOFT_PITY_START = 120`, `HARD_PITY = 150`; tambah konstanta
  `DAILY_PULL_LIMIT = 100`, `DUPE_POINTS_PER_PULL = 100`,
  `DUPE_CONVERSION_POINTS`, `STREAK_BONUS_PER_DAY = 2`, dan
  `STREAK_MAX_BONUS_PULLS = 10`).
- `src/actions/gacha.ts` — Modifikasi (ganti debit koin dengan validasi &
  konsumsi limit harian 00:00 WIB + `bonusPulls`; deteksi kartu baru vs
  duplikat dalam transaksi; konversi duplikat ke `dupePoints` & `bonusPulls`;
  evaluasi & pemberian bonus streak harian atomik pada pull pertama hari WIB;
  panggil `revalidatePath("/history")`; kembalikan DTO baru lengkap dengan info
  konversi & `streakSummary`).
- `src/components/ui/Navbar.tsx` — Modifikasi (ganti badge koin dengan badge
  sisa limit harian `X/100` + badge `bonusPulls` bila > 0; tambah tautan
  navigasi **"Riwayat"** ke `/history` dan badge streak ringkas pada layar
  desktop).
- `src/components/gacha/BannerView.tsx` — Modifikasi (hapus tombol Klaim Harian
  & tampilan koin; tambah tab pemilih multi-banner; tampilkan kuota harian
  `X/100` + reset 00:00 WIB + `Bonus Pull` + progress `dupePoints/100` +
  indikator & notifikasi **Streak Harian**; perbarui modal Detail Drop Rate
  dengan rate v2, pity 120/150, dan tabel konversi duplikat; sinkronisasi state
  dengan props untuk kompatibilitas `<Activity>`).
- `src/components/gacha/SummonAnimation.tsx` — Modifikasi (tampilkan badge
  `BARU` atau `DUPLIKAT (+N poin / +X pull)` pada fase reveal dan ringkasan
  total konversi bonus pull pada fase summary; tambah tombol **"Bagikan"**
  khusus kartu `UR`/`SSR` pada fase reveal; gunakan `HoloCard` desain baru
  dengan varian `reveal`/`grid`, ganti teks khusus mouse menjadi instruksi
  sentuh/universal, serta ketuk kartu pada fase summary membuka
  `CardPreviewModal`).
- `src/components/gacha/HoloCard.tsx` — Modifikasi (redesign visual, frame,
  scrim, tipografi, dan efek holografik per rarity; tambah prop `variant`,
  `interactive`, `flippable`, `isFlipped`, `onFlipChange`, `onSelect`,
  `statusBadge?: "NEW" | "DUPLICATE"`, dan `dupeRewardText?: string`; tambah
  sisi belakang kartu untuk flip 3D; dukung Pointer Events touch-drag tilt +
  tap-to-flip, batasi hover ke `@media (hover: hover)`, dan hormati
  `prefers-reduced-motion`).
- `src/components/gacha/InventoryGrid.tsx` — Modifikasi (tampilkan progress
  koleksi unik terhadap total katalog kartu, mis. `X / 40 Kartu Unik`, dan
  keterangan bahwa duplikat otomatis dikonversi menjadi bonus pull; gunakan
  `HoloCard` varian `grid` yang ringan & responsif di viewport 390px; ketuk
  kartu membuka `CardPreviewModal`).
- `src/app/globals.css` — Modifikasi (tambah keyframes & utilitas CSS ringan
  untuk kilau prismatik UR/SSR, `backface-visibility`, dan fallback
  `prefers-reduced-motion`).
- `src/app/page.tsx` — Modifikasi (hapus query `coins` & `costPerPull` dan
  teks bonus 1.600 koin; tampilkan info Limit 100 Pull/Hari, Konversi Duplikat,
  Hard Pity 150, Streak Harian, dan total 40 kartu).
- `src/app/gacha/page.tsx` — Modifikasi (ambil seluruh banner aktif + seluruh
  `PityTracker` user + status limit harian, `bonusPulls`, dan streak user;
  perbarui `FALLBACK_BANNER` tanpa `costPerPull`).
- `src/app/inventory/page.tsx` — Modifikasi (ganti query `coins` dengan status
  limit harian & streak untuk `Navbar`, ambil total jumlah kartu katalog untuk
  progress koleksi).
- `src/app/(auth)/login/LoginCard.tsx` — Modifikasi (ubah teks deskripsi dari
  "klaim koin harian" menjadi "limit 100 pull/hari, streak harian, dan konversi
  duplikat").
- `public/cards/<13-file-lama>.jpg` — Modifikasi / Timpa (ganti 13 gambar lama
  dengan versi HD terverifikasi; bila ekstensi berubah ke `.webp`, sesuaikan
  `imageUrl` di `prisma/seed.ts` dan hapus file `.jpg` lamanya agar tidak ada
  aset yatim).
- `assets-downloads/ASSETS.md` — Modifikasi (dokumentasikan seluruh 43 aset HD:
  file lokal, karakter, seri, rarity, dimensi & ukuran baru, halaman sumber,
  URL langsung, dan pemegang hak cipta).
- `README.md` — Modifikasi (perbarui dokumentasi mekanik v2, daftar fitur
  termasuk `/history`, bagikan UR/SSR, dan streak harian, migrasi DB, panduan
  seed, serta catatan operasional publikasi OAuth Google).

---

## Keputusan yang Dibutuhkan Master (sebelum eksekusi)

1. **Nilai konversi duplikat (Skema Poin `100 poin = 1 pull`):**
   - Usulan: **R = +20 poin (0,2 pull)**, **SR = +100 poin (+1 pull)**,
     **SSR = +500 poin (+5 pull)**, **UR = +1.500 poin (+15 pull)**.
   - Apakah Master menyetujui skema poin pecahan ini (agar R tetap terkonversi
     tanpa infinite loop), atau ingin angka lain?
2. **Angka pity & rate baru:**
   - Usulan: **UR 0,3% / SSR 1,5% / SR 8,2% / R 90,0%**, **Soft Pity 120**,
     **Hard Pity 150**, 50/50 tetap aktif.
   - Apakah cukup menantang atau ingin lebih ketat/longgar (mis. Hard Pity
     160 atau 180)?
3. **Jumlah kartu & multi-banner:**
   - Usulan: **40 kartu across 8 seri** dalam **3 banner aktif** (tab selector
     di `/gacha`).
   - Apakah Master menyetujui daftar 40 karakter & 3 banner ini, atau ingin
     menambah/mengganti seri/karakter tertentu?
4. **Tampilan koleksi `UserCard.quantity`:**
   - Usulan: `UserCard.quantity` tetap bertambah saat dapat duplikat (untuk
     histori `xN` di inventaris) sementara salinan ke-2 dst. langsung
     dikonversi jadi bonus pull.
   - Jika Master ingin inventaris hanya menampilkan status dimiliki (tanpa
     badge `xN`), beri tahu sebelum eksekusi.
5. **Backup DB Produksi Neon sebelum `prisma db push`:**
   - Penghapusan kolom `coins`, `lastDailyAt`, dan `costPerPull` di Neon
     memerlukan `prisma db push --accept-data-loss`. Konfirmasi bahwa Master
     menyetujui penghapusan ketiga kolom lama tersebut di DB produksi.
6. **Angka bonus Streak Harian (tambahan yang sudah disetujui ruang lingkupnya):**
   - Usulan konkret: **`+2` bonus pull per hari streak** (Hari ke-1 `+2`, Hari
     ke-2 `+4`, Hari ke-3 `+6`, Hari ke-4 `+8`, Hari ke-5 dst. maksimal
     **`+10` bonus pull/hari**), dipicu tepat pada pull pertama setiap hari
     kalender WIB dan masuk ke `bonusPulls` (persisten lintas hari).
   - Konfirmasi apakah angka `+2/hari` (cap `+10`) sudah sesuai, atau ingin
     disesuaikan sebelum eksekusi.

---

## Langkah Eksekusi Berurutan

### 1. Pengunduhan & Verifikasi Aset Gambar HD (40 Kartu + 3 Banner)
- **File target:** `public/cards/*` (43 file), `assets-downloads/ASSETS.md`.
- **Spesifikasi input/output:**
  - Input: Daftar 40 karakter (12 lama + 28 baru) dan 3 banner dari bagian
    Ringkasan Arsitektur.
  - Proses: Unduh gambar asli dari internet mengikuti hirarki sumber
    (Pinterest -> AniList CDN -> Wiki Fandom/Safebooru/Zerochan -> Pixiv
    dengan `Referer: https://www.pixiv.net/` -> MAL large). Ganti seluruh 13
    file lama yang resolusinya di bawah standar HD. Optimalkan ukuran hanya
    bila file > 1,5 MB tanpa menurunkan resolusi di bawah batas minimum.
  - Output: 43 file gambar valid di `public/cards/` (tanpa file yatim lama)
    dan tabel lengkap di `assets-downloads/ASSETS.md` berisi file lokal,
    karakter, seri, rarity, dimensi & ukuran byte aktual, halaman sumber, URL
    langsung, serta pemegang hak cipta.
- **Kriteria validasi:**
  - Skrip verifikasi lokal (Python PIL / `file`) memastikan 43/43 file adalah
    gambar valid (JPEG/WebP/PNG), seluruh 40 kartu memiliki lebar ≥ 500 px dan
    tinggi ≥ 700 px (orientasi potret), seluruh 3 banner memiliki lebar ≥ 800
    px, dan ukuran file berada di 50 KB – 1,5 MB.
  - Tidak ada gambar hasil AI generate; seluruh 43 entri tercatat di
    `assets-downloads/ASSETS.md`.

### 2. Pembaruan Skema Database & Regenerasi Prisma Client
- **File target:** `prisma/schema.prisma`.
- **Spesifikasi input/output:**
  - Perubahan model `User`: hapus field `coins` dan `lastDailyAt`; tambah
    `dailyPullDate String?`, `dailyPullsUsed Int @default(0)`,
    `bonusPulls Int @default(0)`, `dupePoints Int @default(0)`,
    `currentStreak Int @default(0)`, `longestStreak Int @default(0)`, dan
    `lastStreakDate String?`.
  - Perubahan model `Banner`: hapus field `costPerPull`.
  - Perubahan model `PullHistory`: tambah indeks komposit
    `@@index([userId, createdAt])` untuk percepatan query halaman `/history`
    tanpa mengubah kolom maupun data eksisting.
  - Model `Card`, `BannerCard`, `UserCard`, `PityTracker`, `Session`,
    `Account`, `Verification`, serta enum `Rarity` tetap utuh tanpa perubahan
    yang merusak data lama.
  - Jalankan `npx prisma generate`.
- **Kriteria validasi:**
  - `npx prisma validate` dan `npx prisma generate` lolos (exit code 0).
  - Belum mendorong ke DB produksi sebelum langkah seed & logika siap (atau
    dorong di Langkah 10 setelah persetujuan backup).

### 3. Konstanta Gacha v2 & Helper Limit Harian + Konversi Duplikat + Streak Harian
- **File target:** `src/lib/gacha-rates.ts`, `src/lib/daily-limit.ts` (Baru).
- **Spesifikasi input/output fungsi:**
  - `src/lib/gacha-rates.ts`:
    - Hapus `COST_PER_PULL`, `DAILY_REWARD_COINS`, `DAILY_COOLDOWN_MS`.
    - Perbarui `GACHA_RATES` (`UR: 0.003`, `SSR: 0.015`, `SR: 0.082`,
      `R: 0.900`), `SOFT_PITY_START = 120`, `HARD_PITY = 150`.
    - Tambah konstanta `DAILY_PULL_LIMIT = 100`, `DUPE_POINTS_PER_PULL = 100`,
      `DUPE_CONVERSION_POINTS: Record<RarityValue, number>` (`R: 20, SR: 100,
      SSR: 500, UR: 1500`), `STREAK_BONUS_PER_DAY = 2`, dan
      `STREAK_MAX_BONUS_PULLS = 10`.
    - Fungsi murni `getRatesForPity(nextPityCount: number): RarityThresholds`,
      `rollSingleRarity(nextPityCount: number, randomFraction: number): RarityValue`,
      dan `simulatePullBatch(...)` tetap memakai kontrak yang sama namun
      menggunakan ambang 120/150 dan rate v2.
  - `src/lib/daily-limit.ts` (semua fungsi murni, bebas DB agar mudah diuji):
    - `getWibDateKey(date?: Date): string` -> mengembalikan string
      `YYYY-MM-DD` pada zona waktu `Asia/Jakarta` (UTC+7).
    - `getPreviousWibDateKey(wibDateKey: string): string` -> mengembalikan
      kunci tanggal WIB 1 hari sebelumnya (`YYYY-MM-DD`), aman melewati akhir
      bulan & tahun kabisat.
    - `computeDailyLimitState(input: { dailyPullDate: string | null; dailyPullsUsed: number; bonusPulls: number; dupePoints: number; currentStreak?: number; longestStreak?: number; lastStreakDate?: string | null; now?: Date }): DailyLimitSnapshot`
      -> mengembalikan `{ todayWibKey, dailyUsed, dailyRemaining, dailyLimit, bonusPulls, totalAvailable, dupePoints, pointsPerPull, currentStreak, longestStreak, streakActiveToday, nextStreakBonusPulls }`
      dengan reset otomatis bila `dailyPullDate !== todayWibKey` dan proyeksi
      `currentStreak` efektif (`0` bila `lastStreakDate` lebih lama dari
      kemarin).
    - `evaluateDailyStreakOnPull(input: { currentStreak: number; longestStreak: number; lastStreakDate: string | null; todayWibKey: string }): { nextStreak: number; nextLongestStreak: number; nextLastStreakDate: string; streakBonusPulls: number; streakIncremented: boolean }`
      -> pada pull pertama hari WIB: jika `lastStreakDate === yesterdayWibKey`
      maka `nextStreak = currentStreak + 1`; jika tidak maka `nextStreak = 1`;
      hitung `streakBonusPulls = Math.min(nextStreak * STREAK_BONUS_PER_DAY, STREAK_MAX_BONUS_PULLS)`.
      Jika `lastStreakDate === todayWibKey`, kembalikan `streakIncremented: false`
      dan `streakBonusPulls: 0`.
    - `consumePullBudget(state: DailyLimitSnapshot, count: number): { ok: true; nextDailyUsed: number; nextBonusPulls: number; usedFromDaily: number; usedFromBonus: number } | { ok: false; deficit: number }`
      -> memotong `dailyRemaining` dulu, baru `bonusPulls`.
    - `applyDuplicateConversion(currentBonusPulls: number, currentDupePoints: number, duplicateRarities: RarityValue[]): { gainedPoints: number; gainedPulls: number; nextBonusPulls: number; nextDupePoints: number }`
      -> menjumlahkan poin dari `DUPE_CONVERSION_POINTS`, mengonversi tiap
      kelipatan `100` poin menjadi `bonusPulls`, dan menyisakan modulo di
      `nextDupePoints`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` lolos.
  - Uji unit/skrip Node murni:
    1. Simulasi 50.000 pull memverifikasi distribusi dasar mendekati `0,3% /
       1,5% / 8,2% / 90,0%`, tidak ada pull ke-150 tanpa UR, soft pity naik
       mulai pull ke-120, dan setiap 10-pull berisi ≥ 1 SR+.
    2. Uji `getWibDateKey` pada batas 23:59 WIB vs 00:00 WIB (16:59 UTC vs
       17:00 UTC) berpindah hari dengan benar, serta `getPreviousWibDateKey`
       pada batas akhir bulan/tahun (`2026-03-01` -> `2026-02-28`, `2028-03-01`
       -> `2028-02-29`, `2027-01-01` -> `2026-12-31`).
    3. Uji `consumePullBudget` (mis. sisa harian 4 + bonus 10 -> 10-pull
       mengambil 4 harian + 6 bonus; sisa harian 2 + bonus 3 -> 10-pull gagal).
    4. Uji `applyDuplicateConversion` (mis. 3 R duplikat = +60 poin, +0 pull;
       tambah 2 R duplikat lagi = total 100 poin -> +1 pull, sisa 0 poin;
       1 UR duplikat = +15 pull).
    5. Uji `evaluateDailyStreakOnPull`: pull pertama user baru -> streak 1
       (`+2` pull); pull kedua di hari WIB sama -> `streakIncremented: false`
       (`+0` pull); pull hari WIB berikutnya -> streak 2 (`+4` pull); hari ke-5
       & ke-6 -> capped di `+10` pull; bolong 1 hari WIB -> reset ke streak 1
       (`+2` pull) sementara `longestStreak` tetap terjaga.

### 4. Pembaruan Seed Idempotent (3 Banner & 40 Kartu)
- **File target:** `prisma/seed.ts`.
- **Spesifikasi input/output:**
  - Input: Definisi `SEED_BANNERS` (3 banner aktif, ID lama
    `banner-beyond-journeys-end` dipertahankan) dan `SEED_CARDS` (40 kartu,
    12 ID lama dipertahankan, seluruh `imageUrl` menunjuk file aktual di
    `public/cards/`).
  - Proses: Upsert seluruh `Banner`, upsert seluruh `Card`, dan upsert relasi
    `BannerCard` per banner dengan flag `isRateUp` sesuai UR featured tiap
    banner. Tidak menghapus `UserCard`, `PityTracker`, atau `PullHistory`.
  - Output: Log ringkasan jumlah banner, kartu, dan relasi `BannerCard` yang
    di-upsert.
- **Kriteria validasi:**
  - `npx tsc --noEmit` lolos.
  - Setiap `imageUrl` di `prisma/seed.ts` terverifikasi eksis di
    `public/cards/`.

### 5. Refactor Server Action Gacha & Hapus Server Action Koin Harian
- **File target:** `src/actions/gacha.ts` (Modifikasi), `src/actions/reward.ts`
  (Hapus).
- **Spesifikasi input/output fungsi:**
  - Hapus file `src/actions/reward.ts`.
  - `pullGacha(bannerId: string, count: 1 | 10): Promise<PullGachaResult>`:
    - Validasi `bannerId`, `count`, dan sesi (`getServerSession()`).
    - Jalankan seluruh mutasi dalam satu `prisma.$transaction` dengan isolasi
      ketat / row lock (`SELECT ... FOR UPDATE` pada baris `User` via
      `$queryRaw` atau conditional update atomik agar kebal race condition
      klik ganda & pergantian hari 00:00 WIB):
      1. Ambil banner aktif + `BannerCard` + `Card`.
      2. Kunci & baca data limit & streak user (`dailyPullDate`,
         `dailyPullsUsed`, `bonusPulls`, `dupePoints`, `currentStreak`,
         `longestStreak`, `lastStreakDate`), hitung `computeDailyLimitState`,
         lalu `consumePullBudget(state, count)`. Bila gagal -> kembalikan
         `{ ok: false, code: "DAILY_LIMIT_EXCEEDED", error: ... }`.
      3. Ambil `PityTracker` user untuk `bannerId`, jalankan
         `simulatePullBatch` memakai `crypto.randomInt`.
      4. Pilih kartu dari pool rarity (mendukung multi-UR Rate Up di banner
         baru dengan pemilihan acak merata di `rateUpUrPool` bila menang
         50/50).
      5. Ambil daftar `cardId` yang sudah dimiliki user di `UserCard` untuk
         kartu-kartu yang tertarik. Loop berurutan atas hasil `pulledCards`:
         jika `cardId` sudah ada di `ownedSet` -> tandai `isNew: false`,
         `isDuplicate: true`, catat rarity untuk konversi; jika belum -> tandai
         `isNew: true`, `isDuplicate: false`, lalu tambahkan `cardId` ke
         `ownedSet` (sehingga kartu baru yang muncul 2x dalam satu 10-pull
         dihitung 1 baru + 1 duplikat).
      6. Jalankan `applyDuplicateConversion` untuk menghitung `gainedPoints`,
         `gainedPulls`, `nextBonusPulls`, dan `nextDupePoints`, lalu jalankan
         `evaluateDailyStreakOnPull` untuk menghitung `nextStreak`,
         `nextLongestStreak`, `nextLastStreakDate`, dan `streakBonusPulls`
         (tambahkan `streakBonusPulls` ke `nextBonusPulls` secara atomik).
      7. Perbarui `User` (`dailyPullDate`, `dailyPullsUsed`, `bonusPulls`,
         `dupePoints`, `currentStreak`, `longestStreak`, `lastStreakDate`),
         upsert `UserCard` (`quantity: { increment }`), upsert `PityTracker`,
         dan `pullHistory.createMany`.
    - Output sukses (`PullGachaResult`):
      `{ ok: true, cards: PulledCardDTO[], limitState: DailyLimitSnapshot, pityCount: number, isGuaranteed: boolean, conversionSummary: { duplicateCount: number, gainedPoints: number, gainedPulls: number }, streakSummary: { currentStreak: number, longestStreak: number, bonusPullsAwarded: number, incrementedToday: boolean } }`,
      di mana tiap `PulledCardDTO` menambahkan `isNew: boolean`,
      `isDuplicate: boolean`, `convertedPoints: number`.
    - Panggil `revalidatePath("/gacha")`, `revalidatePath("/inventory")`,
      `revalidatePath("/history")`, dan `revalidatePath("/")`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` lolos; tidak ada import `reward.ts`, `coins`, atau
    `costPerPull` yang tersisa di seluruh `src/`.
  - Tidak ada `Math.random()` untuk penentuan rarity atau pemilihan kartu.

### 6. Redesign Visual Kartu (`HoloCard`), Utilitas CSS Holo, Helper Bagikan UR/SSR & Modal Preview Sentuh Mobile
- **File target:** `src/app/globals.css`, `src/lib/share-card.ts` (Baru),
  `src/components/gacha/HoloCard.tsx`,
  `src/components/gacha/CardPreviewModal.tsx` (Baru).
- **Spesifikasi input/output komponen & utilitas:**
  - `src/app/globals.css`:
    - Tambah keyframes CSS ringan berbasis `transform`/`opacity`/`background-position`
      untuk kilau holografik foil SSR & prismatik UR, utilitas
      `backface-hidden` / `preserve-3d` bila diperlukan, serta aturan
      `@media (prefers-reduced-motion: reduce)` untuk mematikan animasi
      shimmer otomatis.
  - `src/lib/share-card.ts` (Baru):
    - `isShareableRarity(rarity: RarityValue): boolean` -> mengembalikan `true`
      hanya untuk `"UR"` dan `"SSR"`.
    - `buildCardSharePayload(card: { name: string; series: string; rarity: RarityValue }, originUrl: string): { title: string; text: string; url: string }`
      -> membentuk judul, pesan pamer singkat berbahasa Indonesia, dan tautan
      publik `<originUrl>/gacha`.
    - `shareRareCard(card: { name: string; series: string; rarity: RarityValue }): Promise<"shared" | "copied" | "cancelled" | "failed">`
      -> mencoba `navigator.share(payload)` terlebih dahulu; bila dibatalkan
      user (`AbortError`) kembalikan `"cancelled"`; bila tidak tersedia,
      fallback ke `navigator.clipboard.writeText(...)` dan kembalikan
      `"copied"`.
  - `src/components/gacha/HoloCard.tsx`:
    - Kontrak props (`HoloCardProps`): pertahankan `name`, `series`, `rarity`,
      `imageUrl`, `description?`, `quantity?`, `isRateUp?`, `className?`;
      tambah `variant?: "grid" | "reveal" | "preview"` (default `"grid"`),
      `interactive?: boolean` (default `true` untuk `reveal`/`preview`, `false`
      untuk `grid` pada layar sentuh agar scroll ringan), `flippable?: boolean`,
      `isFlipped?: boolean`, `onFlipChange?: (flipped: boolean) => void`,
      `onSelect?: () => void`, `statusBadge?: "NEW" | "DUPLICATE"`, dan
      `dupeRewardText?: string`.
    - Visual & tipografi: desain ulang bingkai & ornamen per rarity (`R`, `SR`,
      `SSR`, `UR`), scrim gradasi bawah berlapis, penataan badge atas/bawah
      anti-tumpuk, serta penyembunyian deskripsi pada varian `grid` agar
      terbaca bersih di lebar kartu ~168px (viewport 390px).
    - Sisi belakang kartu: saat `flippable` aktif, tampilkan sisi belakang
      3D (`rotateY(180deg)`, `backface-visibility: hidden`) berisi nama, seri,
      tier rarity, deskripsi penuh, dan info koleksi/konversi.
    - Interaksi sentuh & pointer: pada mode `interactive`, tangani
      `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`
      dengan `setPointerCapture` dan `touch-action: none` untuk 3D tilt +
      pergerakan glare holografik. Terapkan deteksi ambang jarak `< 8px` &
      durasi `< 300ms` untuk membedakan *tap* (flip / `onSelect`) dari *drag*
      (tilt). Bungkus efek hover dengan `@media (hover: hover)` agar bebas
      *sticky hover*. Hormati `prefers-reduced-motion`.
  - `src/components/gacha/CardPreviewModal.tsx`:
    - Kontrak props: `card: { name: string; series: string; rarity: RarityValue; imageUrl: string; description?: string | null; quantity?: number; isRateUp?: boolean; statusBadge?: "NEW" | "DUPLICATE"; dupeRewardText?: string } | null`, `onClose: () => void`.
    - Perilaku: menampilkan overlay terpusat dengan kartu `HoloCard` varian
      `"preview"` (`interactive` & `flippable` aktif), ukuran responsif
      `min(82vw, 340px)` pada layar kecil, petunjuk gestur universal ("Geser
      kartu untuk tilt 3D · Ketuk untuk balik"), tombol eksplisit "Balik Kartu",
      tombol **"Bagikan"** (hanya muncul bila `isShareableRarity(card.rarity)`
      bernilai `true`, memanggil `shareRareCard` dan menampilkan status
      `"Tersalin!"` ~2 detik saat fallback clipboard), tombol "Tutup" (semua
      tombol aksi berukuran sentuh `≥ 44×44px`), dukungan tombol `Escape` di
      desktop, dan penguncian scroll body saat modal terbuka.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos tanpa warning unused import.
  - Uji pada viewport mobile `390×844px` (emulasi touch / perangkat nyata):
    1. Touch drag pada kartu di `CardPreviewModal` memiringkan kartu &
       menggerakkan kilau holografik tanpa ikut menggulir halaman belakang.
    2. Ketuk singkat (`< 8px`) membalik kartu depan <-> belakang dengan
       transisi mulus; geser jauh (`≥ 8px`) hanya tilt dan tidak memicu flip.
    3. Tombol "Balik Kartu", "Bagikan" (pada kartu UR/SSR), dan "Tutup"
       memiliki ukuran sentuh `≥ 44×44px`, tidak terpotong, dan seluruh teks
       nama/seri/badge/deskripsi terbaca jelas tanpa overflow horizontal.
    4. Kartu `R` dan `SR` tidak menampilkan tombol "Bagikan"; kartu `UR`/`SSR`
       menampilkan tombol "Bagikan" yang memicu `navigator.share` atau fallback
       clipboard dengan umpan balik `"Tersalin!"`.
    5. Tidak ada fitur kartu yang hanya bisa diakses lewat mouse hover.
    6. Dengan `prefers-reduced-motion: reduce`, shimmer/tilt nonaktif namun
       flip & info kartu tetap berfungsi normal.

### 7. Pembaruan Komponen UI Gacha & Inventaris (`Navbar`, `SummonAnimation`, `BannerView`, `InventoryGrid`)
- **File target:** `src/components/ui/Navbar.tsx`,
  `src/components/gacha/SummonAnimation.tsx`,
  `src/components/gacha/BannerView.tsx`,
  `src/components/gacha/InventoryGrid.tsx`.
- **Spesifikasi input/output komponen:**
  - `Navbar.tsx`: ganti prop `user.coins` menjadi `user.dailyRemaining`,
    `user.dailyLimit`, `user.bonusPulls`, dan `user.currentStreak?: number`.
    Tampilkan pill kuota harian (mis. `84/100 Pull`), pill bonus pull bila
    `bonusPulls > 0` (mis. `+6 Bonus`), badge streak ringkas khusus desktop
    (`md:flex`, bila `currentStreak > 0`), serta tambahkan tautan navigasi
    **"Riwayat"** (`/history`, ikon `History` dari `lucide-react`).
  - `SummonAnimation.tsx`: terima prop tambahan `conversionSummary?: {
    duplicateCount: number; gainedPoints: number; gainedPulls: number }`.
    - Fase `reveal`: gunakan `HoloCard` varian `"reveal"` (`interactive` &
      `flippable` aktif), tampilkan badge `BARU` atau `DUPLIKAT (+N poin)`,
      tampilkan tombol **"Bagikan"** (`≥ 44×44px`, memanggil `shareRareCard`)
      khusus ketika kartu yang sedang terungkap ber-rarity `UR` atau `SSR`,
      serta pertahankan tombol Next/Skip yang nyaman di ibu jari mobile.
    - Fase `summary`: gunakan `HoloCard` varian `"grid"`, ganti teks khusus
      kursor mouse dengan petunjuk universal (ketuk kartu untuk preview 3D &
      detail), hubungkan ketuk kartu ke `CardPreviewModal`, dan tampilkan
      banner ringkasan konversi (mis. "7 duplikat dikonversi -> +240 poin (+2
      Bonus Pull)").
  - `BannerView.tsx`:
    - Terima `banners: BannerItem[]` (multi-banner), `initialPityByBanner:
      Record<string, { pityCount: number; isGuaranteed: boolean }>`, dan
      `initialLimitState: DailyLimitSnapshot | null`.
    - Hapus tombol Klaim Harian dan seluruh ikon/label koin.
    - Tambah tab pemilih banner (menampilkan 3 banner aktif) dan perbarui
      tampilan pity/50-50 sesuai banner yang sedang dipilih.
    - Tampilkan panel kuota: sisa harian `X / 100` (keterangan reset 00:00
      WIB), `Bonus Pull: Y`, progress `Poin Duplikat: Z / 100`, serta
      indikator **Streak Harian** (hari streak aktif, status aktif hari ini,
      dan pratinjau bonus pull hari berikutnya).
    - Ketika respon `pullGacha` mengembalikan
      `streakSummary.incrementedToday === true`, tampilkan banner/toast
      notifikasi singkat (mis. `"Streak Hari ke-3! +6 Bonus Pull ditambahkan."`).
    - Sinkronkan state lokal saat props server berubah (mitigasi `<Activity>`
      di Next.js 16.5 `cacheComponents: true`).
    - Tombol `1x Pull` dan `10x Pull` menampilkan biaya dalam satuan pull
      (`1 Pull` / `10 Pull`) dan otomatis nonaktif bila `totalAvailable < count`.
    - Modal Detail Drop Rate diperbarui: rate v2 (`0,3% / 1,5% / 8,2% / 90%`),
      Soft Pity 120 / Hard Pity 150, tabel nilai konversi duplikat, ringkasan
      bonus streak harian (`+2/hari`, maks `+10`), dan daftar 40 kartu banner
      dengan filter/scroll rapi.
  - `InventoryGrid.tsx`: terima prop `totalCatalogCards: number`; tampilkan
    bar/teks progres koleksi unik (`X / 40 Kartu Unik`), tetap pertahankan
    filter Rarity & Series (kini mencakup 8 seri), serta keterangan singkat
    konversi duplikat. Render kartu memakai `HoloCard` varian `"grid"` dengan
    prop `onSelect` untuk membuka `CardPreviewModal` saat kartu diketuk.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos tanpa warning unused import.
  - Uji pada viewport `390×844px`: navbar (4 tautan: Beranda, Gacha,
    Inventaris, Riwayat), grid inventaris 2-kolom, panel kuota + streak, dan
    summary 10-pull tidak mengalami overflow horizontal, scroll tetap mulus
    tanpa konflik touch-drag, ketuk kartu membuka `CardPreviewModal`, dan
    tombol Bagikan muncul khusus untuk kartu `UR`/`SSR`.

### 8. Halaman Riwayat Pull (`/history`) & Komponen `PullHistoryList`
- **File target:** `src/app/history/page.tsx` (Baru),
  `src/components/gacha/PullHistoryList.tsx` (Baru).
- **Spesifikasi input/output:**
  - `src/app/history/page.tsx`:
    - Pertahankan pola `<Suspense><HistoryContent /></Suspense>` (tanpa
      `export const dynamic` / `export const runtime`).
    - Terima `searchParams: Promise<{ page?: string; rarity?: string; banner?: string }>`.
    - Cek sesi via `getServerSession()`; redirect ke `/login` bila belum masuk.
    - Query paralel ke Prisma:
      1. Data limit & streak user untuk `Navbar` via `computeDailyLimitState`.
      2. Daftar banner aktif untuk opsi filter.
      3. `prisma.pullHistory.findMany` dengan filter opsional `rarity` &
         `bannerId`, `include: { card: true, banner: { select: { id: true, title: true } } }`,
         `orderBy: { createdAt: "desc" }`, `skip: (page - 1) * 20`, `take: 20`.
      4. `prisma.pullHistory.count` (total sesuai filter untuk paginasi) serta
         ringkasan jumlah total pull, `UR`, dan `SSR` user.
    - Serialisasi `createdAt` ke ISO string sebelum diteruskan ke klien.
  - `src/components/gacha/PullHistoryList.tsx`:
    - Kontrak props: `entries: PullHistoryEntryDTO[]`, `banners: { id: string; title: string }[]`,
      `stats: { totalPulls: number; urCount: number; ssrCount: number }`,
      `pagination: { page: number; pageSize: number; totalItems: number; totalPages: number }`,
      `activeFilters: { rarity: string; bannerId: string }`.
    - Menampilkan kartu statistik ringkas, kontrol filter Rarity & Banner
      (memperbarui query URL `?rarity=...&banner=...&page=1`), daftar entri
      responsif (thumbnail kartu, nama, seri, badge rarity, nama banner,
      timestamp WIB berformat `Asia/Jakarta`), kontrol navigasi halaman
      Sebelumnya / Berikutnya, empty state ramah saat belum ada riwayat, serta
      membuka `CardPreviewModal` saat entri diketuk.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji pada viewport desktop & mobile `390×844px`: `/history` mengalihkan ke
    `/login` saat belum login; saat login menampilkan riwayat terurut terbaru,
    timestamp memakai WIB, filter rarity/banner & paginasi bekerja tanpa error,
    dan tidak ada overflow horizontal.

### 9. Pembaruan Halaman App Router (`/`, `/gacha`, `/inventory`, `/login`) & README
- **File target:** `src/app/page.tsx`, `src/app/gacha/page.tsx`,
  `src/app/inventory/page.tsx`, `src/app/(auth)/login/LoginCard.tsx`,
  `README.md`.
- **Spesifikasi input/output:**
  - `src/app/page.tsx`: pertahankan pola `<Suspense><HomeContent /></Suspense>`.
    Ganti query `coins`/`costPerPull` dengan limit harian & streak user serta
    jumlah banner aktif + total kartu katalog. Perbarui copywriting hero &
    kartu fitur (100 Pull/Hari, Streak Harian, Konversi Duplikat, Hard Pity
    150, 40 Karakter HD).
  - `src/app/gacha/page.tsx`: pertahankan `<Suspense><GachaContent /></Suspense>`.
    Query semua banner aktif (`where: { isActive: true }`), semua
    `PityTracker` user, dan status limit + streak user lewat
    `computeDailyLimitState`. Perbarui `FALLBACK_BANNER` tanpa `costPerPull`.
  - `src/app/inventory/page.tsx`: pertahankan `<Suspense><InventoryContent /></Suspense>`.
    Query status limit & streak user untuk `Navbar` + `prisma.card.count()`
    untuk `totalCatalogCards`.
  - `src/app/(auth)/login/LoginCard.tsx`: perbarui copywriting tanpa menyebut
    koin harian.
  - `README.md`: perbarui dokumentasi aturan v2 (termasuk halaman `/history`,
    tombol bagikan kartu UR/SSR, sistem streak harian WIB, migrasi skema, dan
    catatan operasional publikasi OAuth Google).
- **Kriteria validasi:**
  - `npm run lint`, `npx tsc --noEmit`, dan `npm run build` seluruhnya lolos
    (exit code 0) tanpa error `cacheComponents` / dynamic prerender.

### 10. Migrasi Database Produksi Neon, Seed v2 & Verifikasi End-to-End (Desktop & Mobile 390px)
- **File target:** Database Neon (via `DATABASE_URL` & `DIRECT_URL` di
  `.env.local` — tidak mengubah file kode).
- **Spesifikasi langkah migrasi aman:**
  1. Verifikasi data eksisting di Neon (hitung jumlah baris `User`, `UserCard`,
     `PityTracker`, `PullHistory`) sebelum perubahan.
  2. Ekspor backup ringkas / pastikan Neon branch/point-in-time recovery siap
     sebelum drop kolom `coins`, `lastDailyAt`, `costPerPull`.
  3. Jalankan `npx prisma db push --accept-data-loss` (hanya setelah
     konfirmasi Master di Keputusan no. 5).
  4. Jalankan `npx prisma db seed` dua kali untuk memverifikasi idempotensi
     (hasil akhir tepat 3 banner aktif dan 40 kartu tanpa duplikat).
  5. Verifikasi data user lama (`UserCard`, `PityTracker`, `PullHistory`)
     masih utuh dengan jumlah baris sama.
  6. Uji smoke test dengan `npm run start`: HTTP 200 di `/`, `/gacha`,
     `/inventory` & `/history` (redirect `/login` bila belum login), `/login`,
     serta uji rendering gambar kartu HD, tampilan kartu & interaksi sentuh
     (`CardPreviewModal`, touch drag tilt, tap-to-flip, tombol Bagikan UR/SSR)
     pada viewport mobile `390×844px` (`hasTouch: true`), dan pengujian
     transaksi pull + streak + pencatatan `/history` (bila sesi uji tersedia;
     bila tidak, laporkan bagian login/pull live sebagai "belum terverifikasi
     live").
- **Kriteria validasi:**
  - `prisma db push` & `prisma db seed` (2x) exit code 0.
  - `npm run lint`, `npx tsc --noEmit`, `npm run build` exit code 0.
  - Smoke test seluruh rute (termasuk `/history`) dan aset gambar (43 file di
    `/cards/*`) merespons HTTP 200 (atau 307 redirect `/login` untuk rute
    terproteksi saat anonim); verifikasi visual desktop & mobile `390×844px`
    via Playwright (`visual-check/check.py` atau skrip verifikasi viewport
    390px dengan `hasTouch: true`) memastikan tidak ada horizontal overflow,
    teks kartu terbaca jelas, dan gestur sentuh tilt/flip bekerja tanpa error
    konsol.

### 11. Publikasi Aplikasi OAuth Google ke Produksi (Operasional — Non-Kode)
- **Target:** Google Cloud Console → **Google Auth Platform** (dilakukan oleh
  Master secara manual di browser; **tidak ada file kode yang diubah**).
- **Spesifikasi langkah operasional:**
  1. Buka proyek OAuth `gacha-kartu-anime` di Google Cloud Console →
     **Google Auth Platform → Clients**, pastikan Authorized JavaScript Origins
     memuat `https://gacha-kartu-anime.vercel.app` dan Authorized Redirect URIs
     memuat `https://gacha-kartu-anime.vercel.app/api/auth/callback/google`.
  2. Buka **Google Auth Platform → Data Access** dan pastikan hanya
     *non-sensitive scopes* (`openid`, `email`, `profile`) yang terdaftar.
  3. Buka **Google Auth Platform → Audience** → ubah **Publishing status** dari
     *Testing* menjadi **In Production** dengan menekan tombol **Publish App**
     dan konfirmasi dialognya.
- **Kriteria validasi:**
  - Status di halaman **Audience** berubah menjadi **In Production**.
  - Uji login end-to-end di `https://gacha-kartu-anime.vercel.app/login`
    menggunakan akun Google **di luar** daftar *Test Users* sebelumnya: berhasil
    melewati layar consent tanpa error *"Access blocked: app has not completed
    the Google verification process"* / *"Error 403: access_denied"*, masuk ke
    `/gacha`, dan sesi tersimpan normal.

---

## Risiko & Edge Cases

1. **Infinite Pull Loop dari Konversi Duplikat:**
   - Jika nilai konversi duplikat R terlalu besar (mis. 1 duplikat R = 1 pull),
     limit pemain tidak pernah habis saat koleksi penuh.
   - *Mitigasi:* Skema `dupePoints` (`R = 20`, `SR = 100`, `SSR = 500`,
     `UR = 1500` dengan `100 poin = 1 bonus pull`) mengunci ekspektasi
     pengembalian maksimal di ~0,50 pull/pull dan diuji dengan simulasi
     Monte Carlo sebelum rilis.
2. **Duplikat Ganda dalam Satu Batch 10-Pull:**
   - Jika pemain belum punya kartu X, lalu mendapat 2 kartu X sekaligus dalam
     satu 10x pull, kartu X pertama harus berstatus **BARU** (`+0 poin`) dan
     kartu X kedua harus langsung berstatus **DUPLIKAT** (dikonversi ke poin).
   - *Mitigasi:* `pullGacha` melacak `ownedSet` secara berurutan per roll di
     dalam loop transaksi, bukan hanya mengecek `UserCard` di akhir batch.
3. **Race Condition Klik Pull Ganda & Batas Tengah Malam 00:00 WIB:**
   - Dua request `pullGacha` paralel saat sisa kuota 10 bisa menembus limit
     100/hari atau menggandakan `bonusPulls` bila tidak dikunci.
   - *Mitigasi:* Satu `prisma.$transaction` per pull disertai penguncian baris
     `User` (`SELECT ... FOR UPDATE` pada transaksi PostgreSQL) sebelum
     membaca/menghitung reset `dailyPullDate` WIB, memotong kuota, dan
     menambah `bonusPulls`/`dupePoints`.
4. **Migrasi Kolom Lama di DB Produksi Neon:**
   - Menghapus `User.coins`, `User.lastDailyAt`, dan `Banner.costPerPull`
     bersifat destruktif terhadap 3 kolom tersebut dan membutuhkan flag
     `--accept-data-loss` pada `prisma db push`.
   - *Mitigasi:* Verifikasi jumlah baris `UserCard`/`PityTracker`/`PullHistory`
     sebelum & sesudah push, jangan pernah menjalankan `prisma db push
     --force-reset`, dan konfirmasi persetujuan Master sebelum push ke Neon.
5. **Next.js 16.5 `cacheComponents: true` & React `<Activity>`:**
   - Menambahkan `export const dynamic = "force-dynamic"` atau memindahkan
     `getServerSession()` ke luar `<Suspense>` akan menggagalkan `next build`.
   - Selain itu, `<Activity>` mempertahankan state komponen klien saat
     berpindah halaman, sehingga angka kuota harian di `BannerView.tsx` bisa
     tampak basi bila tidak disinkronkan dengan props server terbaru.
   - *Mitigasi:* Pertahankan `<Suspense>` di seluruh halaman dinamis, larang
     `dynamic`/`runtime` segment config, dan sinkronkan state lokal
     `BannerView.tsx` terhadap perubahan props.
6. **Blokir Unduhan Gambar HD (Pixiv 403 / Pinterest / Anti-Bot):**
   - `i.pximg.net` menolak unduhan tanpa header `Referer: https://www.pixiv.net/`,
     dan sebagian situs menerapkan proteksi anti-bot/CAPTCHA.
   - *Mitigasi:* Terapkan hirarki fallback (Pinterest -> AniList CDN -> Wiki
     Fandom/Safebooru/Zerochan -> Pixiv dengan Referer -> MAL large). Bila
     terkena CAPTCHA/403 keras, JANGAN mengakali — langsung pindah ke sumber
     fallback dan validasi setiap file dengan pemeriksaan magic bytes &
     resolusi minimum (≥ 500×700 untuk kartu).
7. **Ukuran Repositori & Performa Muat 43 Gambar HD:**
   - 43 gambar HD tak terkompresi (> 3 MB per file) bisa membengkakkan repo
     Git (> 130 MB) dan memperlambat deploy Vercel.
   - *Mitigasi:* Batasi ukuran tiap file maksimal 1,5 MB (target ideal 100–400
     KB dalam JPEG/WebP berkualitas tinggi) dan tetap gunakan `next/image`
     dengan `sizes` yang tepat.
8. **Hak Cipta Artwork Anime:**
   - Seluruh artwork karakter anime adalah milik pemegang hak cipta/ilustrator
     masing-masing. Proyek ini adalah *fan project* non-komersial Master;
     Executor hanya mengunduh dari sumber publik dan mencatat URL sumber +
     atribusi di `assets-downloads/ASSETS.md` tanpa mengklaim kepemilikan.
9. **Konsistensi Tampilan Multi-Banner & 40 Kartu di Modal Drop Rate:**
   - Daftar 40 kartu di modal Detail Drop Rate bisa terlalu panjang di layar
     ponsel jika tidak dikelompokkan.
   - *Mitigasi:* Kelompokkan daftar kartu di modal berdasarkan Rarity (UR ->
     SSR -> SR -> R) dengan container scrollable (`max-h-[85vh] overflow-y-auto`).
10. **Konflik Gestur Touch-Drag Tilt vs Scroll Halaman & Flip Tidak Disengaja:**
    - Memasang `touch-action: none` langsung pada kartu di dalam grid inventaris
      akan membuat pengguna gagal menggulir halaman di HP; sebaliknya, tanpa
      `touch-action: none` di modal preview, drag tilt akan ikut menggulir layar
      dan melepaskan jari bisa memicu flip tak disengaja.
    - *Mitigasi:* Nonaktifkan tilt drag di varian `grid` (hanya ketuk untuk
      membuka `CardPreviewModal`), pasang `touch-action: none` +
      `setPointerCapture` khusus di varian `preview` dan `reveal`, pisahkan tap
      vs drag dengan ambang `< 8px` & `< 300ms`, serta sediakan tombol eksplisit
      "Balik Kartu".
11. **Performa & Frame Drop Efek Holografik pada Perangkat Mobile Kelas Menengah:**
    - Efek foil 3D aktif serentak pada 10–40 kartu, atau penggunaan
      `backdrop-filter` / `filter: blur()` beranimasi, dapat menyebabkan jank
      dan pemanasan di HP.
    - *Mitigasi:* Batasi tilt 3D & glare dinamis hanya pada satu kartu aktif
      (`CardPreviewModal` / fase `reveal`), gunakan properti GPU-composited
      (`transform`, `opacity`) tanpa `backdrop-filter` per kartu di grid, serta
      hormati `prefers-reduced-motion: reduce`.
12. **Kepadatan Teks, Badge Bertumpuk & Sticky Hover di Viewport Mobile (390px):**
    - Pada lebar 390px, grid 2-kolom hanya memberi lebar ~168px per kartu;
      deskripsi panjang atau terlalu banyak badge akan menutupi wajah karakter
      HD, sementara pseudo-class `:hover` biasa di iOS/Android sering tertahan
      (*sticky hover*) setelah diketuk.
    - *Mitigasi:* Sembunyikan deskripsi di varian `grid` (pindah ke sisi
      belakang kartu & `CardPreviewModal`), susun slot badge atas/bawah dengan
      hierarki ketat, batasi efek hover ke `@media (hover: hover)`, dan
      verifikasi tata letak langsung pada viewport `390×844px`.
13. **Publikasi OAuth Google & Kesesuaian Konfigurasi Produksi:**
    - Jika aplikasi OAuth belum dipublikasikan ke *In Production* atau terdapat
      ketidaksesuaian Authorized Redirect URI, pengguna publik di luar daftar
      *Test Users* akan terkena `Error 403: access_denied` atau
      `redirect_uri_mismatch`.
    - *Mitigasi:* Pastikan hanya *non-sensitive scopes* (`openid`, `email`,
      `profile`) yang dipakai, verifikasi ulang Origins & Redirect URI domain
      Vercel produksi sebelum menekan *Publish App*, lalu uji login memakai
      akun Google di luar daftar *Test Users*.
14. **Pertumbuhan Baris `PullHistory` & Performa Halaman `/history`:**
    - Dengan limit 100 pull/hari + bonus, satu user aktif bisa mengumpulkan
      ribuan baris `PullHistory` dalam beberapa minggu; memuat seluruh baris
      sekaligus tanpa indeks akan memperlambat query dan membebani DOM mobile.
    - *Mitigasi:* Tambahkan indeks komposit `@@index([userId, createdAt])` pada
      `PullHistory`, terapkan paginasi server-side (`20` entri/halaman) serta
      filtering di sisi query database.
15. **Ketersediaan Web Share API, Clipboard & `AbortError` Lintas Browser:**
    - `navigator.share` hanya tersedia pada konteks aman (HTTPS/`localhost`)
      dan terutama di browser mobile, serta melempar `AbortError` ketika
      pengguna menutup dialog bagikan; sementara `navigator.clipboard.writeText`
      bisa gagal jika izin clipboard dibatasi.
    - *Mitigasi:* Lakukan deteksi fitur bertingkat di `src/lib/share-card.ts`
      (`navigator.share` -> `navigator.clipboard.writeText` -> kembalikan
      status `"failed"` ramah tanpa crash), dan tangani `AbortError` secara
      hening sebagai `"cancelled"`.
16. **Edge Case Streak Harian (Klik Ganda, Batas 00:00 WIB & Transisi Bulan/Tahun):**
    - Dua request `pullGacha` paralel tepat pada pull pertama hari WIB dapat
      menggandakan kredit streak dan `streakBonusPulls`, sementara kalkulasi
      tanggal kemarin yang naif bisa salah pada 1 Maret (tahun biasa vs kabisat)
      atau 1 Januari.
    - *Mitigasi:* Evaluasi streak dieksekusi atomik di dalam transaksi
      `pullGacha` sesudah baris `User` dikunci (`SELECT ... FOR UPDATE`), dan
      `getPreviousWibDateKey` menggunakan aritmetika kalender UTC+7 yang diuji
      khusus pada batas 23:59/00:00 WIB, akhir bulan, tahun kabisat, dan
      pergantian tahun.
