# Rencana Implementasi v3 — Ekspansi Roster (84 Kartu, 18 Seri, 5 Banner) + Perbaikan UI

Disusun oleh Ai Hayasaka (Software Architect / Planner), berdasarkan brief
Master (`BRIEF-v3.md`, perintah 2026-12-10 19:53 WIB) dan audit repositori
`gacha-kartu-anime` (Next.js 16.5.0, React 19.3.1, Prisma 6.19.3, Better Auth
1.7.30, Tailwind v4, Motion).

Status persetujuan Master: **BELUM — menunggu persetujuan atau revisi Master
atas daftar roster, banner, dan perbaikan UI di bawah sebelum eksekusi.**

Aturan keras Executor (Eiai Nano):
- Patuhi daftar file, nama fungsi, kontrak input/output, dan arsitektur dalam
  rencana ini.
- Jangan menambah library eksternal baru tanpa revisi rencana.
- Patuhi `AGENTS.md` proyek ini (Next.js 16.5 dengan `cacheComponents: true`
  dan `partialPrefetching: true` — JANGAN menambah `export const dynamic`,
  `export const runtime`, atau `export const revalidate`; komponen pembaca
  sesi/DB wajib tetap di dalam `<Suspense>`; state klien harus disinkronkan
  dengan props server terbaru karena React `<Activity>` menahan komponen tetap
  mounted saat navigasi — lihat `node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md`).
- Setelah setiap perubahan kode, wajib jalankan linter (`npm run lint`) dan
  typecheck (`npx tsc --noEmit`) via terminal.
- Jika error berulang 3 kali pada langkah yang sama, HENTIKAN eksekusi dan
  laporkan log error + analisis penyebab agar Planner merevisi rencana.
- Laporan selesai wajib memuat: Status (`BERHASIL` / `BUTUH REVISI RENCANA`),
  File yang Dimodifikasi, dan Bukti Verifikasi (ringkasan output terminal).

---

## Ringkasan Arsitektur

V3 adalah ekspansi konten + polish UI **tanpa mengubah satu pun mekanik v2**.
Roster membesar dari **40 kartu / 8 seri / 3 banner** menjadi **84 kartu /
18 seri / 5 banner** (44 kartu baru: 6 UR, 10 SSR, 15 SR, 13 R), dengan 2
banner baru yang rate-up-nya memakai UR dari seri baru. Seluruh kartu baru
masuk ke pool lengkap semua banner (arsitektur v2: setiap banner berisi
seluruh katalog), sehingga logika `pullGacha` di `src/actions/gacha.ts`
**tidak perlu diubah sama sekali**. Seed bersifat **aditif murni** (upsert
entri baru saja, tanpa reset user, koleksi, pity, dan riwayat), dan
`prisma/schema.prisma` **tidak berubah** (tidak ada kolom/tabel baru).

Di sisi UI, v3 memperbaiki kekurangan yang ditemukan pada audit halaman
per halaman (lihat § "Analisis UI Saat Ini"): angka katalog yang masih
di-hardcode (40 kartu / 8 seri), hero beranda yang hanya menampilkan 1 banner,
tab banner yang hanya muat 3, modal drop rate yang akan menjadi sangat panjang
dengan 84 kartu, inventaris yang tidak bisa melihat kartu yang belum dimiliki,
riwayat yang statistiknya belum lengkap, urutan reveal summon yang datar, dan
foil SSR yang kalah mencolok dibanding UR.

### 1. Keadaan Saat Ini (v2, Live — Hasil Audit Repo)

- **Stack:** Next.js 16.5.0 (`cacheComponents: true`, `partialPrefetching:
  true`), React 19.3.1, Prisma 6.19.3, Better Auth 1.7.30, Tailwind v4,
  Motion 15.0.2, Lucide React, Neon PostgreSQL.
- **Roster v2 (40 kartu):** UR 6, SSR 10, SR 12, R 12; 8 seri (Frieren: Beyond
  Journey's End, Jujutsu Kaisen, Attack on Titan, Demon Slayer, One Piece,
  Solo Leveling, Chainsaw Man, Spy x Family); 3 banner aktif
  (`banner-beyond-journeys-end`, `banner-cursed-domain`,
  `banner-grand-legends`).
- **Mekanik v2 (BEKU — JANGAN diubah):** limit 100 pull/hari reset 00:00 WIB;
  konversi duplikat R+20 / SR+100 / SSR+500 / UR+1500 poin (100 poin = 1 bonus
  pull); rate UR 0,3% / SSR 1,5% / SR 8,2% / R 90%; soft pity 120, hard pity
  150, 50/50 tetap, garansi min 1 SR+ per 10-pull; streak +2 s/d +10 bonus
  pull/hari. Seluruh konstanta ini tinggal di `src/lib/gacha-rates.ts` dan
  **tidak disentuh** di v3.
- **Seed v2 (`prisma/seed.ts`):** sudah idempotent — `upsert` untuk `Banner`,
  `Card`, dan `BannerCard` (loop semua banner × semua kartu, flag `isRateUp`
  dari `rateUpCardIds`). Pola ini dipakai lagi untuk v3: tambah entri baru,
  jangan ubah entri lama.
- **Pemilihan kartu saat pull (`src/actions/gacha.ts`):** rarity di-roll dulu
  (`simulatePullBatch`), lalu kartu dipilih acak merata dari pool rarity di
  banner tersebut; bila menang 50/50, pool menyempit ke `rateUpUrPool`.
  Konsekuensi menambah kartu: peluang per rarity **tetap**, peluang per kartu
  individual mengecil (UR: 0,3% dibagi 12 kartu, bukan 6) — ini yang
  diinginkan (nilai kejar tiap kartu naik), bukan bug.
- **Pekerjaan paralel (jangan bentrok):** 9 gambar kartu sedang diganti agen
  lain dengan nama file yang sama (anya-r, armin-r, fern-ssr, nezuko-sr,
  yor-ssr, nami-sr, yuji-r, igris-ssr, eren-sr). Seluruh file baru v3 memakai
  nama file yang **tidak menabrak** 43 file di `public/cards/` maupun 9 file
  tersebut. Sebelum Langkah 1, Executor wajib memastikan ke agen utama
  apakah upload penggantian ke-9 gambar sudah selesai; bila belum, Langkah 1
  tetap boleh jalan (nama file disjoin), tetapi cek visual akhir (Langkah 14)
  baru dilakukan setelah penggantian selesai.

### 2. Ekspansi Roster: 40 → 84 Kartu, 8 → 18 Seri

**Target dan alasan:** +44 kartu (total 84). Angka ini dipilih karena (a)
sebanding dengan usaha sourcing v2 (43 gambar) sehingga realistis dikerjakan
dalam satu eksekusi; (b) cukup besar untuk terasa "sebanyak-banyaknya"
(lebih dari 2× lipat katalog) tanpa membuat tiap kartu individual terlalu
langka — dengan 12 UR, peluang satu UR spesifik per pull ≈ 0,025% (masih
dalam jangkauan hard pity 150); (c) ukuran repo bertambah ±9–10 MB (estimasi
rata-rata ±200 KB/gambar) sehingga total `public/cards/` ≈ 89 file / ±18 MB,
masih aman untuk GitHub dan build Vercel; (d) seed loop menjadi 5 banner ×
84 kartu = 420 upsert `BannerCard`, masih ringan.

**Seri baru (10 seri) — alasan pemilihan:**
1. **Naruto** — waralaba anime terbesar; art resmi melimpah dan aman
   (key visual, poster film), karakter sangat ikonik (Naruto, Sasuke).
2. **Bleach** — seri shonen besar dengan art resmi melimpah; Ichigo layak UR.
3. **One Punch Man** — sangat populer, art Saitama/Genos mudah didapat dan
   bersih; memberi variasi komedi-aksi.
4. **Death Note** — satu-satunya seri non-pertarungan; art Light/L resmi dan
   aman; memberi variasi genre (thriller psikologis).
5. **Hunter x Hunter** — klasik shonen yang dicari kolektor; art Gon/Killua
   melimpah di AniList/Fandom.
6. **Black Clover** — shonen populer aktif; Asta/Yuno memberi UR/SSR baru
   yang kuat.
7. **Re:Zero** — sangat populer di kalangan kolektor kartu (Rem/Emilia);
   art melimpah dan aman bila dipilih versi sopan.
8. **Dragon Ball** — waralaba terbesar kedua setelah Naruto; Goku adalah UR
   yang hampir wajib ada di gacha anime.
9. **Fairy Tail** — shonen guild besar; art Natsu/Erza/Lucy mudah didapat.
10. **Tokyo Revengers** — seri populer dengan art karakter yang bersih dan
    mudah didapat; memberi variasi tema geng jalanan modern.
Seri yang **tidak** dipilih dan alasannya: *Jujutsu Kaisen* dkk. sudah ada;
*Vinland Saga* / *Berserk* dilewati karena art resminya lebih gelap dan
berdarah (berisiko gagal kriteria kecerahan); *Sword Art Online* dilewati
karena art resminya banyak yang bernuansa game-poster ber-watermark.

**Daftar 44 kartu baru** (ID, nama, seri, rarity, file gambar, deskripsi
seed Bahasa Indonesia, `isLimited`, alasan rarity):

#### UR Baru (6 kartu — `isLimited: true`, mengikuti konvensi UR v2)

| ID | Nama | Seri | File | Deskripsi seed | Alasan UR |
|---|---|---|---|---|---|
| `card-naruto-ur` | Naruto Uzumaki | Naruto | `naruto-ur.jpg` | Ninja Konoha pembawa tekad api yang bermimpi menjadi Hokage. | Protagonis waralaba terbesar; ikon global. |
| `card-ichigo-ur` | Ichigo Kurosaki | Bleach | `ichigo-ur.jpg` | Shinigami pengganti dengan Zanpakuto Zangetsu yang membelah takdir. | Protagonis Bleach; Bankai sangat ikonik. |
| `card-saitama-ur` | Saitama | One Punch Man | `saitama-ur.jpg` | Pahlawan botak yang mengalahkan musuh apa pun dengan satu pukulan. | Karakter paling ikonik OPM; meme + kuat. |
| `card-gon-ur` | Gon Freecss | Hunter x Hunter | `gon-ur.jpg` | Pemburu muda dengan hati murni dan kekuatan Nen yang meledak. | Protagonis HxH; transformasi dewasa ikonik. |
| `card-asta-ur` | Asta | Black Clover | `asta-ur.jpg` | Penyihir tanpa mana yang menebas takdir dengan pedang anti-sihir. | Protagonis Black Clover; underdog ikonik. |
| `card-goku-ur` | Son Goku | Dragon Ball | `goku-ur.jpg` | Saiyan legendaris yang terus melampaui batas demi pertarungan terkuat. | Ikon anime terbesar sepanjang masa. |

#### SSR Baru (10 kartu — `isLimited: false`)

| ID | Nama | Seri | File | Deskripsi seed | Alasan SSR |
|---|---|---|---|---|---|
| `card-sasuke-ssr` | Sasuke Uchiha | Naruto | `sasuke-ssr.jpg` | Uchiha terakhir pewaris Sharingan yang menempuh jalan penebusan. | Rival Naruto; popularitas setara protagonis. |
| `card-rukia-ssr` | Rukia Kuchiki | Bleach | `rukia-ssr.jpg` | Shinigami dari Soul Society yang memberikan kekuatan pada Ichigo. | Deuteragonis Bleach; sangat populer. |
| `card-genos-ssr` | Genos | One Punch Man | `genos-ssr.jpg` | Cyborg murid Saitama yang memburu kekuatan demi balas dendam. | Karakter kedua terpopuler OPM. |
| `card-light-ssr` | Light Yagami | Death Note | `light-ssr.jpg` | Siswa jenius pemilik Death Note yang ingin menciptakan dunia baru. | Protagonis Death Note; ikon thriller. |
| `card-killua-ssr` | Killua Zoldyck | Hunter x Hunter | `killua-ssr.jpg` | Assassin keluarga Zoldyck yang menjadi sahabat setia Gon. | Karakter terpopuler HxH. |
| `card-yuno-ssr` | Yuno | Black Clover | `yuno-ssr.jpg` | Jenius sihir angin dan rival Asta yang tenang dan karismatik. | Rival Asta; sihir paling elegan. |
| `card-rem-ssr` | Rem | Re:Zero | `rem-ssr.jpg` | Maid oni kembar yang setia melindungi Subaru dengan morningstar. | Karakter paling dicari Re:Zero. |
| `card-vegeta-ssr` | Vegeta | Dragon Ball | `vegeta-ssr.jpg` | Pangeran Saiyan yang sombong namun tak pernah menyerah mengejar Goku. | Rival Goku; popularitas legendaris. |
| `card-natsu-ssr` | Natsu Dragneel | Fairy Tail | `natsu-ssr.jpg` | Dragon Slayer Api dari Fairy Tail yang bertarung dengan semangat membara. | Protagonis Fairy Tail. |
| `card-mikey-ssr` | Manjiro "Mikey" Sano | Tokyo Revengers | `mikey-ssr.jpg` | Pemimpin Tokyo Manji Gang yang karismatik dan tak terkalahkan. | Karakter paling ikonik Tokyo Revengers. |

#### SR Baru (15 kartu — `isLimited: false`)

| ID | Nama | Seri | File | Deskripsi seed |
|---|---|---|---|---|
| `card-kakashi-sr` | Kakashi Hatake | Naruto | `kakashi-sr.jpg` | Jōnin Copy Ninja Konoha dengan Sharingan dan seribu jutsu. |
| `card-sakura-sr` | Sakura Haruno | Naruto | `sakura-sr.jpg` | Ninja medis Konoha dengan kekuatan dahsyat warisan Tsunade. |
| `card-byakuya-sr` | Byakuya Kuchiki | Bleach | `byakuya-sr.jpg` | Kapten Divisi 6 Gotei 13 dengan Senbonzakura yang anggun mematikan. |
| `card-tatsumaki-sr` | Tatsumaki | One Punch Man | `tatsumaki-sr.jpg` | Esper peringkat S kelas 2, Tornado of Terror yang tak tertandingi. |
| `card-l-sr` | L | Death Note | `l-sr.jpg` | Detektif misterius terbesar dunia yang memburu Kira tanpa henti. |
| `card-kurapika-sr` | Kurapika | Hunter x Hunter | `kurapika-sr.jpg` | Pemburu terakhir klan Kurta dengan mata merah Scarlet Eyes. |
| `card-noelle-sr` | Noelle Silva | Black Clover | `noelle-sr.jpg` | Bangsawan Silva dengan sihir air yang tak terkendali namun dahsyat. |
| `card-emilia-sr` | Emilia | Re:Zero | `emilia-sr.jpg` | Setengah elf kandidat raja dengan roh Puck dan sihir es. |
| `card-piccolo-sr` | Piccolo | Dragon Ball | `piccolo-sr.jpg` | Namekian bijak guru Gohan yang melindungi Bumi dengan Makankosappo. |
| `card-erza-sr` | Erza Scarlet | Fairy Tail | `erza-sr.jpg` | Titania penyihir armor yang tak terkalahkan dan setia pada guild. |
| `card-lucy-sr` | Lucy Heartfilia | Fairy Tail | `lucy-sr.jpg` | Celestial Spirit Mage Fairy Tail dengan kunci roh bintang. |
| `card-draken-sr` | Ken "Draken" Ryuguji | Tokyo Revengers | `draken-sr.jpg` | Wakil pemimpin Toman yang setia dan menjadi penyeimbang Mikey. |
| `card-giyu-sr` | Giyu Tomioka | Demon Slayer | `giyu-sr.jpg` | Hashira Air yang tenang dan menjadi mentor diam-diam Tanjiro. |
| `card-robin-sr` | Nico Robin | One Piece | `robin-sr.jpg` | Arkeolog Topi Jerami pembaca Poneglyph dengan Hana Hana no Mi. |
| `card-maki-sr` | Maki Zenin | Jujutsu Kaisen | `maki-sr.jpg` | Penyihir Zenin yang menolak takdir klan dengan senjata terkutuk. |

#### R Baru (13 kartu — `isLimited: false`)

| ID | Nama | Seri | File | Deskripsi seed |
|---|---|---|---|---|
| `card-hinata-r` | Hinata Hyuga | Naruto | `hinata-r.jpg` | Pewaris klan Hyuga dengan Byakugan dan tekad yang lembut namun kuat. |
| `card-renji-r` | Renji Abarai | Bleach | `renji-r.jpg` | Wakil kapten Divisi 6 dengan Zabimaru yang liar dan setia. |
| `card-kon-r` | Kon | Bleach | `kon-r.jpg` | Boneka singa usil yang selalu mencari tubuh dan perhatian. |
| `card-leorio-r` | Leorio Paradinight | Hunter x Hunter | `leorio-r.jpg` | Calon dokter yang bercita-cita menyembuhkan semua orang secara gratis. |
| `card-luck-r` | Luck Voltia | Black Clover | `luck-r.jpg` | Penyihir petir Black Bulls yang haus pertarungan seru. |
| `card-subaru-r` | Subaru Natsuki | Re:Zero | `subaru-r.jpg` | Pemuda yang kembali dari kematian demi melindungi orang yang dicintainya. |
| `card-ram-r` | Ram | Re:Zero | `ram-r.jpg` | Maid oni kembar kakak Rem dengan sihir angin yang tajam. |
| `card-krillin-r` | Krillin | Dragon Ball | `krillin-r.jpg` | Sahabat manusia terkuat Goku dengan Destructo Disc yang mematikan. |
| `card-bulma-r` | Bulma | Dragon Ball | `bulma-r.jpg` | Ilmuwan jenius kapsul dan sahabat pertama Goku dalam petualangan. |
| `card-gray-r` | Gray Fullbuster | Fairy Tail | `gray-r.jpg` | Penyihir es Fairy Tail rival Natsu dengan gaya bertarung dingin. |
| `card-takemichi-r` | Takemichi Hanagaki | Tokyo Revengers | `takemichi-r.jpg` | Pemuda yang melompati waktu demi menyelamatkan teman-temannya. |
| `card-chifuyu-r` | Chifuyu Matsuno | Tokyo Revengers | `chifuyu-r.jpg` | Wakil kapten Divisi 1 Toman yang setia pada Takemichi. |
| `card-ubel-r` | Übel | Frieren: Beyond Journey's End | `ubel-r.jpg` | Penyihir Kelas Satu yang berbahaya dengan sihir Reelseiden. |

**Distribusi akhir (84 kartu):** UR 12 (6 lama + 6 baru), SSR 20 (10 + 10),
SR 27 (12 + 15), R 25 (12 + 13). **18 seri** (8 lama + 10 baru).

### 3. Rencana Banner (3 → 5 Banner Aktif)

- **Prinsip:** mengikuti arsitektur v2 — setiap banner berisi **pool lengkap
  84 kartu**; yang membedakan hanya UR Rate Up. `PityTracker` sudah
  `@@unique([userId, bannerId])`, jadi banner baru didukung native tanpa
  perubahan skema maupun logika pull.
- **Banner lama dipertahankan apa adanya** (ID, judul, gambar, Rate Up, dan
  `startDate` tidak diubah; pity user di ketiganya tidak di-reset).
- **Banner baru:**
  1. `banner-shonen-legends` — judul **"Shonen Legends — Naruto & Goku Rate
     Up"**, gambar `/cards/banner-shonen-legends.jpg`, `startDate`
     `2026-04-01T00:00:00.000Z`, Rate Up: `card-naruto-ur`, `card-goku-ur`.
  2. `banner-unbound-heroes` — judul **"Unbound Heroes — Ichigo, Saitama,
     Gon & Asta Rate Up"**, gambar `/cards/banner-unbound-heroes.jpg`,
     `startDate` `2026-05-01T00:00:00.000Z`, Rate Up: `card-ichigo-ur`,
     `card-saitama-ur`, `card-gon-ur`, `card-asta-ur`.
- **Catatan keseimbangan:** banner ke-5 punya 4 UR Rate Up (terbanyak).
  Saat menang 50/50, pemilihan di `rateUpUrPool` bersifat acak merata
  (lihat `src/actions/gacha.ts`), jadi tiap UR Rate Up di banner ini punya
  peluang 1/4 dari kemenangan 50/50 — dapat diterima karena keempatnya UR
  baru yang sama-sama dicari. Bila Master ingin banner ke-5 dipecah menjadi
  dua banner (2 + 2 Rate Up), itu revisi kecil: tambah 1 entri banner di
  seed + 1 gambar banner, tanpa perubahan kode lain.
- **Pity banner baru:** `PityTracker` untuk banner baru dibuat saat pull
  pertama user di banner tersebut (pity mulai 0, `isGuaranteed: false`) —
  adil, karena banner tersebut baru ada.
- **Fallback offline (`FALLBACK_BANNERS` di `src/app/gacha/page.tsx`):**
  sengaja **tidak diubah** — fallback hanya untuk mode DB-offline dan tetap
  menampilkan 1 banner Frieren + 2 kartu sebagai pratinjau.

### 4. Kriteria Seleksi Gambar (Aturan Master — Berlaku Penuh)

Seluruh 46 file baru (44 kartu + 2 banner) **WAJIB diunduh dari internet,
TIDAK BOLEH dibuat/digenerate dengan AI**, dan **WAJIB dianalisis
kelayakannya SEBELUM dipakai** (pelajaran dari audit 2026-12-10 yang
menemukan 9 gambar tidak layak di v2). Analisis dilakukan terhadap tiap
kandidat sebelum file ditulis ke `public/cards/`:

**Checklist kelayakan (tolak kandidat bila satu pun gagal):**
1. **SFW & berpakaian lengkap** — tidak ada pakaian renang, pakaian dalam,
   atau pose suggestif. Perhatian khusus untuk karakter berikut: Hinata,
   Sakura, Lucy, Emilia, Ram, Rem (hindari art maid/bikini yang suggestif —
   pilih versi maid sopan/pose normal), Bulma (hindari art klasik yang
   suggestif), Kon (boneka — pastikan bukan pose vulgar).
2. **Karakter di bawah umur** (Hinata muda, Kon, Ram/Rem, Subaru muda)
   **tidak boleh** dalam pakaian renang/pakaian dalam/pose suggestif —
   aturan tanpa pengecualian.
3. **Kualitas visual:** tidak terlalu gelap (karakter tetap terbaca jelas),
   tidak buram, karakter memenuhi ≥ 60% tinggi frame, bukan crop wajah
   sempit, bukan screenshot berkualitas rendah.
4. **Identitas benar:** verifikasi bahwa art tersebut benar karakter yang
   dimaksud (cek nama di halaman sumber, bukan dari nama file unduhan).
5. **Tanpa watermark besar** atau teks yang menutupi karakter (watermark
   kecil di sudut masih dapat diterima bila tidak mengganggu).

**Kriteria kualitas mengikuti rarity (aturan Master 2026-12-10 19:48 WIB):**
- **UR (6):** art paling bagus dan detail — key visual/poster resmi atau
  fanart kualitas poster; komposisi dramatis, warna hidup, karakter penuh.
  Target lebar ideal ≥ 1000 px.
- **SSR (10):** art detail tinggi, pose ikonik karakter, latar jelas.
  Target lebar ideal ≥ 850 px.
- **SR (15):** official art / fanart bersih, karakter mudah dikenali,
  komposisi rapi. Target lebar ideal ≥ 700 px.
- **R (13):** art bersih, karakter mudah dikenali. Batas minimum teknis
  tetap berlaku.
- **Banner (2):** visual lebar ≥ 800 px, komposisi poster (banyak karakter
  atau key visual seri), judul banner tetap terbaca di atasnya.

**Kriteria teknis (sama seperti v2):** format JPEG valid (cek magic bytes /
PIL, bukan HTML error); kartu portrait lebar ≥ 500 px dan tinggi ≥ 700 px
(ideal ≥ 700×1050, rasio mendekati 2:3 atau 3:4); banner lebar ≥ 800 px;
ukuran file 50 KB – 1,5 MB (bila sumber asli > 1,5 MB, optimalkan lokal ke
JPEG quality ~88 tanpa menurunkan resolusi di bawah batas minimum).

**Hirarki sumber & fallback (sama seperti v2):**
1. Pinterest (`i.pinimg.com/originals/` atau `/736x/`) — prioritas utama
   portrait HD.
2. AniList CDN (`s4.anilist.co/file/anilistcdn/character/large/`) — portrait
   resmi bersih, sangat andal.
3. Wiki Fandom (`static.wikia.nocookie.net` tanpa parameter scale-down) /
   Safebooru **rating:safe saja** (JANGAN pernah pakai
   `rating:questionable`/`explicit`) / Zerochan (SFW saja).
4. Pixiv (`i.pximg.net`) — hanya bila sumber 1–3 tidak memadai; WAJIB header
   `Referer: https://www.pixiv.net/`; bila diblokir (403/429/CAPTCHA), JANGAN
   mengakali — langsung fallback.
5. MyAnimeList CDN versi large — fallback terakhir bila memenuhi ambang
   resolusi.
6. Situs resmi anime (mis. `kimetsu.com`, situs resmi Naruto/Bleach) —
   diterima sebagai sumber bila resolusinya memenuhi syarat.

**Dokumentasi:** seluruh 46 entri baru dicatat di
`assets-downloads/ASSETS.md` (format tabel yang sama seperti v2: file lokal,
karakter, seri, rarity, dimensi & ukuran aktual, halaman sumber, URL langsung,
pemegang hak cipta). Pemegang hak cipta per seri baru: Naruto © Masashi
Kishimoto / Shueisha, Pierrot; Bleach © Tite Kubo / Shueisha, Pierrot; One
Punch Man © ONE, Yusuke Murata / Shueisha; Death Note © Tsugumi Ohba, Takeshi
Obata / Shueisha; Hunter x Hunter © Yoshihiro Togashi / Shueisha; Black
Clover © Yūki Tabata / Shueisha, Pierrot; Re:Zero © Tappei Nagatsuki /
KADOKAWA; Dragon Ball © Akira Toriyama / Shueisha, Toei Animation; Fairy
Tail © Hiro Mashima / Kodansha; Tokyo Revengers © Ken Wakui / Kodansha.

### 5. Analisis UI Saat Ini (Temuan Audit per Halaman)

Audit dilakukan dengan membaca langsung `src/app/page.tsx`,
`src/app/gacha/page.tsx`, `src/app/inventory/page.tsx`,
`src/app/history/page.tsx`, `src/components/gacha/BannerView.tsx`,
`HoloCard.tsx`, `CardPreviewModal.tsx`, `InventoryGrid.tsx`,
`SummonAnimation.tsx`, `PullHistoryList.tsx`, `src/components/ui/Navbar.tsx`,
dan `src/app/globals.css`.

1. **Beranda (`src/app/page.tsx`) — angka hardcode & hero 1 banner:**
   - Baris 211: teks "Koleksi {totalCardsCount} karakter HD dari **8 seri
     anime populer (Frieren, Jujutsu Kaisen, ...)**" — jumlah seri dan daftar
     seri di-hardcode; akan salah saat seri menjadi 18.
   - Hero kanan hanya menampilkan `activeBanners[0]` (banner Frieren) —
     dengan 5 banner, 4 banner lainnya tidak terlihat dari beranda.
   - Tidak ada footer di situs (tidak ada tautan Privacy dari halaman mana
     pun; `/privacy` hanya bisa diakses lewat URL langsung).
2. **Gacha (`BannerView.tsx`) — tab tidak muat 5 banner & modal kepanjangan:**
   - Tab pemilih banner memakai `grid sm:grid-cols-3` — dengan 5 banner,
     grid 3 kolom membuat baris terakhir hanya 2 tab (tampilan timpang);
     thumbnail tab hanya 36 px (terlalu kecil untuk membedakan banner).
   - Showcase hanya menampilkan 1 kartu Rate Up pertama (`rateUpCards[0]`)
     — banner dengan 2–4 Rate Up (mis. banner baru dengan 4 UR) hanya
     menampilkan satu nama.
   - Modal "Detail Drop Rate" menampilkan daftar **seluruh kartu banner**
     sekaligus — dengan 84 kartu, daftar menjadi sangat panjang dan modal
     sulit dijelajahi.
3. **Inventaris (`InventoryGrid.tsx` + `src/app/inventory/page.tsx`) —
   tidak ada katalog & hardcode 40:**
   - Empty state (baris 82) menyebut "mengoleksi **40 karakter** anime HD!"
     — hardcode, akan salah saat katalog menjadi 84.
   - Hanya kartu yang **sudah dimiliki** yang bisa dilihat; tidak ada cara
     melihat kartu yang belum dimiliki (target koleksi tidak terlihat).
   - Tidak ada progres per seri (hanya progres total `X / 84`).
   - Sortir hanya satu (rarity desc, diurutkan server); tidak ada sortir
     Nama A–Z / Terbaru / Jumlah xN.
4. **Riwayat (`PullHistoryList.tsx` + `src/app/history/page.tsx`) —
   statistik belum lengkap:**
   - Kartu statistik hanya Total Pull, UR, SSR — tidak ada SR, tidak ada
     jumlah kartu unik yang pernah diperoleh, tidak ada distribusi rarity.
   - Selain itu sudah baik (filter, paginasi 20, format WIB, preview modal).
5. **Summon (`SummonAnimation.tsx`) — urutan reveal datar:**
   - Kartu terungkap sesuai urutan pull (acak) — kartu UR bisa muncul
     pertama sehingga momen puncak hilang; konvensi gacha umum adalah
     reveal dari rarity terendah ke tertinggi (UR terakhir).
   - Selain itu sudah baik (aura per rarity, Skip, Bagikan UR/SSR, ringkasan
     konversi).
6. **Kartu (`HoloCard.tsx` + `globals.css`) — foil SSR kalah mencolok:**
   - UR punya border prismatik beranimasi (`holo-prismatic-border`); SSR
     hanya punya foil statis + sheen sweep di varian non-grid — di grid
     inventaris, SSR nyaris tidak terbedakan dari SR secara visual.
   - Selain itu sudah baik (frame per rarity, flip 3D, tilt sentuh, tap
     flip, `prefers-reduced-motion`).
7. **Preview Modal (`CardPreviewModal.tsx`) — tidak ada jalan ke inventaris:**
   - Modal hanya punya Balik / Bagikan / Tutup; dari preview tidak ada jalan
     pintas kembali ke inventaris, dan fokus keyboard tidak diarahkan saat
     modal dibuka.
8. **Navbar (`Navbar.tsx`) — sudah memadai:** 4 tautan + pill kuota/bonus/
   streak; tidak perlu diubah di v3 (mode Katalog tinggal di dalam halaman
   `/inventory`).
9. **Teks statis lain:** `README.md` menyebut "40 Karakter HD (8 Seri) &
   3 Banner Aktif" dan "`X / 40 Kartu Unik`" — wajib diperbarui ke 84/18/5.

### 6. Strategi Data & Migrasi (Seed Aditif — Tanpa Reset)

- **Tidak ada perubahan `prisma/schema.prisma`.** Tidak ada kolom/tabel/
  indeks baru di v3, sehingga **tidak diperlukan `prisma db push`** untuk
  skema. (Bila Executor menemukan keharusan perubahan skema saat eksekusi,
  hentikan dan minta revisi rencana — jangan dorong skema tanpa persetujuan.)
- **Seed aditif di `prisma/seed.ts`:** tambah 2 entri ke `SEED_BANNERS` dan
  44 entri ke `SEED_CARDS` (tabel lengkap di §2). **Jangan ubah, hapus, atau
  tulis ulang entri lama** (ID, judul, `imageUrl`, deskripsi, `isLimited`
  lama dipertahankan). Loop upsert `BannerCard` yang sudah ada otomatis
  membuat relasi untuk banner baru: total akhir `BannerCard` = 5 × 84 = 420.
- **Keamanan data:** `upsert` tidak menghapus `UserCard`, `PityTracker`,
  atau `PullHistory`. `PityTracker` banner lama tidak tersentuh; banner baru
  mulai dari pity 0. `User` tidak disentuh sama sekali oleh seed.
- **Backup sebelum seed:** meski seed bersifat upsert yang aman, tetap buat
  backup JSON data produksi Neon terlebih dahulu (pola yang sama seperti
  backup pra-migrasi v2 di `workspace/exports/gacha-neon-backup-pre-v2.json`;
  file backup berisi data pengguna dan **tidak boleh dibagikan**).
- **Perintah seed:** sama seperti v2 — jalankan dengan `.env.local`
  dimuat ke shell terlebih dahulu (Prisma CLI tidak membaca `.env.local`
  sendiri): `set -a; . ./.env.local; set +a` lalu `npx prisma db seed`.
  Pastikan koneksi database langsung sudah diizinkan (Settings → Permissions
  → Direct network protocols → databases = Ask + approval host Neon port
  5432, seperti pada v1/v2).
- **Verifikasi data setelah seed (wajib, terhadap Neon live):**
  - `SELECT count(*) FROM "Card"` = **84**; per rarity: UR 12, SSR 20,
    SR 27, R 25.
  - `SELECT count(*) FROM "Banner" WHERE "isActive" = true` = **5**.
  - `SELECT "bannerId", count(*) FROM "BannerCard" GROUP BY "bannerId"` =
    **84** untuk tiap banner (total 420).
  - `SELECT count(*) FROM "UserCard"`, `"PityTracker"`, `"PullHistory"`
    **sama persis** sebelum dan sesudah seed (bandingkan angka yang dicatat
    di backup/langkah pra-seed).
  - `SELECT count(*) FROM "Card" WHERE "imageUrl" NOT LIKE '/cards/%'` = 0
    (semua kartu menunjuk file lokal).
  - Spot-check 1 user lama: koleksi dan pity-nya utuh; lakukan 1 pull
    test di staging lokal (bukan produksi) bila memungkinkan.

### 7. Catatan Kompatibilitas Next.js 16.5 (`cacheComponents: true`)

- Proyek mengaktifkan `cacheComponents: true` dan `partialPrefetching: true`
  di `next.config.ts` (terverifikasi di
  `node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md`).
- Semua pembacaan sesi (`getServerSession`) dan query DB per-request pada
  `/`, `/gacha`, `/inventory`, `/history` wajib tetap berada di dalam
  `<Suspense>` — pola yang sudah dipakai di semua halaman tersebut.
- **JANGAN** menambah `export const dynamic`, `export const runtime`, atau
  `export const revalidate` pada rute mana pun.
- Karena `cacheComponents: true` memakai React `<Activity>` untuk menahan
  komponen klien tetap mounted (`"hidden"`) saat navigasi, state klien
  (filter inventaris, tab katalog, tab banner terpilih, state modal) harus
  disinkronkan dengan props server terbaru — ikuti pola `*Override` +
  perbandingan `base` yang sudah ada di `BannerView.tsx`, dan terapkan pola
  yang sama pada state baru di `InventoryGrid.tsx` bila props berubah.
- Halaman `/inventory` v3 akan mengambil **seluruh katalog (84 kartu)** +
  `UserCard` user — tetap ringan (84 baris kecil); jangan tambahkan
  `include` berat yang tidak dipakai.

---

## Daftar File Terdampak

### Buat Baru
- `public/cards/<44-karakter-baru>.jpg` — Buat Baru (44 file gambar kartu baru HD, nama file sesuai tabel §2).
- `public/cards/banner-shonen-legends.jpg` — Buat Baru (visual banner 4).
- `public/cards/banner-unbound-heroes.jpg` — Buat Baru (visual banner 5).

### Modifikasi
- `prisma/seed.ts` — Modifikasi (tambah 2 entri `SEED_BANNERS` + 44 entri `SEED_CARDS`; JANGAN ubah entri lama; loop upsert `BannerCard` yang sudah ada dipakai apa adanya).
- `assets-downloads/ASSETS.md` — Modifikasi (tambah 46 entri baru dengan format tabel yang sama seperti v2; perbarui judul/angka total dari 43 menjadi 89 file).
- `src/app/page.tsx` — Modifikasi (hitung jumlah seri dari DB — `distinct series` — ganti hardcode "8 seri" dan daftar seri; tambah section showcase 5 banner di bawah hero).
- `src/app/layout.tsx` — Modifikasi (tambah footer global: tautan Beranda/Gacha/Inventaris/Riwayat/Privacy + disclaimer fan project non-komersial).
- `src/components/gacha/BannerView.tsx` — Modifikasi (tab banner 5 buah responsif + thumbnail lebih besar; strip kartu Rate Up banner; modal drop rate dengan collapse per rarity + pencarian).
- `src/app/inventory/page.tsx` — Modifikasi (ambil seluruh katalog `Card` + `obtainedAt` untuk DTO; teruskan `catalog` dan `owned` ke `InventoryGrid`).
- `src/components/gacha/InventoryGrid.tsx` — Modifikasi (mode Katalog dengan kartu belum dimiliki; progres per seri; sortir; hapus hardcode "40 karakter" di empty state; sinkronisasi state dengan props untuk kompatibilitas `<Activity>`).
- `src/app/history/page.tsx` — Modifikasi (tambah count SR + jumlah kartu unik yang pernah diperoleh user).
- `src/components/gacha/PullHistoryList.tsx` — Modifikasi (tampilkan statistik SR + distribusi rarity + kartu unik).
- `src/components/gacha/SummonAnimation.tsx` — Modifikasi (urutkan kartu reveal dari rarity terendah ke tertinggi; ringkasan tetap urutan pull).
- `src/components/gacha/HoloCard.tsx` — Modifikasi (tambah border emas beranimasi untuk SSR, mengikuti pola border prismatik UR).
- `src/app/globals.css` — Modifikasi (tambah keyframes + utilitas `holo-gold-border` untuk SSR, dengan fallback `prefers-reduced-motion`).
- `src/components/gacha/CardPreviewModal.tsx` — Modifikasi (tambah tombol "Lihat di Inventaris" + fokus otomatis ke tombol Tutup saat modal dibuka).
- `README.md` — Modifikasi (perbarui "40 Karakter HD (8 Seri) & 3 Banner Aktif" → "84 Karakter HD (18 Seri) & 5 Banner Aktif"; perbarui "`X / 40 Kartu Unik`" → "`X / 84 Kartu Unik`"; perbarui daftar fitur: mode Katalog, showcase banner, statistik riwayat).

### Tidak Diubah (Beku v3)
- `prisma/schema.prisma` — Tidak berubah (tidak ada migrasi skema).
- `src/lib/gacha-rates.ts` — Tidak berubah (rate/pity/konversi/streak beku).
- `src/actions/gacha.ts` — Tidak berubah (logika pull sudah generik terhadap jumlah kartu/banner).
- `src/lib/daily-limit.ts`, `src/lib/share-card.ts`, `src/lib/auth.ts`,
  `src/lib/auth-client.ts`, `src/lib/prisma.ts` — Tidak berubah.
- `src/components/ui/Navbar.tsx` — Tidak berubah.
- `src/app/(auth)/login/*`, `src/app/privacy/page.tsx`,
  `src/app/api/auth/[...all]/route.ts` — Tidak berubah.
- `src/app/gacha/page.tsx` — Tidak berubah (fallback offline dipertahankan;
  query banner/kartu sudah generik).

---

## Keputusan yang Dibutuhkan Master (sebelum eksekusi)

1. **Daftar 44 kartu baru + 10 seri baru + 2 banner baru:**
   - Usulan lengkap ada di tabel §2–§3 (Naruto, Bleach, One Punch Man, Death
     Note, Hunter x Hunter, Black Clover, Re:Zero, Dragon Ball, Fairy Tail,
     Tokyo Revengers + 4 kartu tambahan seri lama).
   - Apakah Master menyetujui seluruh daftar ini, atau ingin mengganti/
     menghapus seri/karakter tertentu (mis. Tokyo Revengers diganti seri lain)?
2. **Target total 84 kartu (dari 40):**
   - Usulan: 84 kartu (UR 12, SSR 20, SR 27, R 25) dalam 18 seri dan
     5 banner. Apakah target ini cukup, atau Master ingin lebih banyak/
     lebih sedikit?
3. **Banner ke-5 dengan 4 UR Rate Up:**
   - Usulan: "Unbound Heroes" dengan Rate Up Ichigo, Saitama, Gon, Asta
     (4 UR). Alternatif: pecah menjadi 2 banner (2 + 2 Rate Up) sehingga
     total 6 banner — butuh 1 gambar banner tambahan.
   - Apakah Master setuju 4 Rate Up dalam satu banner?
4. **Mode Katalog di inventaris (kartu belum dimiliki ditampilkan):**
   - Usulan: tab "Katalog" menampilkan seluruh 84 kartu; yang belum dimiliki
     tampil grayscale + badge "Belum Dimiliki" (tetap bisa di-preview).
   - Apakah Master menyetujui kartu yang belum dimiliki ditampilkan, atau
     inventaris tetap hanya menampilkan kartu yang sudah dimiliki?
5. **Urutan reveal summon (rarity terendah → tertinggi):**
   - Usulan: fase reveal menampilkan kartu dari R dulu, UR terakhir, untuk
     ketegangan gacha. Ringkasan tetap urutan pull asli.
   - Apakah Master menyetujui perubahan urutan reveal ini?
6. **Backup DB Produksi Neon sebelum seed:**
   - Seed v3 bersifat upsert aditif (aman, tanpa penghapusan), tetapi backup
     JSON tetap dibuat dulu sebagai pengaman (pola yang sama seperti v2).
   - Konfirmasi bahwa Master menyetujui backup + seed aditif di DB produksi.

---

## Langkah Eksekusi Berurutan

### 1. Pengunduhan & Verifikasi Gambar Kartu Baru — Seri 1–5 (19 Kartu)
- **File target:** `public/cards/naruto-ur.jpg`, `sasuke-ssr.jpg`,
  `kakashi-sr.jpg`, `sakura-sr.jpg`, `hinata-r.jpg`, `ichigo-ur.jpg`,
  `rukia-ssr.jpg`, `byakuya-sr.jpg`, `renji-r.jpg`, `kon-r.jpg`,
  `saitama-ur.jpg`, `genos-ssr.jpg`, `tatsumaki-sr.jpg`, `light-ssr.jpg`,
  `l-sr.jpg`, `gon-ur.jpg`, `killua-ssr.jpg`, `kurapika-sr.jpg`,
  `leorio-r.jpg` (19 file); `assets-downloads/ASSETS.md` (tambah 19 entri).
- **Spesifikasi input/output:**
  - Input: daftar 19 karakter (Naruto 5, Bleach 5, One Punch Man 3, Death
    Note 2, Hunter x Hunter 4) dari tabel §2.
  - Proses: unduh dari internet mengikuti hirarki sumber §4 (Pinterest →
    AniList CDN → Fandom/Safebooru rating:safe/Zerochan → Pixiv dengan
    `Referer: https://www.pixiv.net/` → MAL large → situs resmi). **Analisis
    kelayakan tiap kandidat SEBELUM dipakai** dengan checklist §4 (SFW,
    berpakaian lengkap, bukan anak di bawah umur dalam pakaian renang/dalam,
    tidak terlalu gelap/buram, karakter ≥ 60% tinggi frame, identitas benar,
    tanpa watermark besar). Tolak kandidat yang gagal satu checklist dan cari
    kandidat lain — jangan pakai gambar yang "hampir layak".
  - Kualitas mengikuti rarity: UR (Naruto, Ichigo, Saitama, Gon) memakai art
    paling bagus/detail (target lebar ≥ 1000 px); SSR (Sasuke, Rukia, Genos,
    Light, Killua) detail tinggi (target ≥ 850 px); SR (Kakashi, Sakura,
    Byakuya, Tatsumaki, L, Kurapika) bersih (target ≥ 700 px); R (Hinata,
    Renji, Kon, Leorio) bersih dengan batas minimum teknis.
  - Output: 19 file JPG valid di `public/cards/` + 19 baris baru di
    `assets-downloads/ASSETS.md` (file lokal, karakter, seri, rarity,
    dimensi & ukuran aktual, halaman sumber, URL langsung, pemegang hak
    cipta).
- **Kriteria validasi:**
  - Skrip verifikasi lokal (Python PIL / `file`): 19/19 file adalah JPEG
    valid, seluruhnya portrait lebar ≥ 500 px dan tinggi ≥ 700 px, ukuran
    50 KB – 1,5 MB.
  - Contact sheet 19 gambar diperiksa visual oleh agen utama: tiap gambar
    benar karakternya, SFW, tidak gelap/buram, dan kualitasnya sepadan
    dengan rarity-nya (UR paling detail).
  - Tidak ada gambar hasil AI generate; seluruh 19 entri tercatat di
    `assets-downloads/ASSETS.md`; tidak ada nama file yang menabrak file
    yang sudah ada.

### 2. Pengunduhan & Verifikasi Gambar Kartu Baru — Seri 6–10 + Tambahan Seri Lama + 2 Banner (27 File)
- **File target:** `public/cards/asta-ur.jpg`, `yuno-ssr.jpg`,
  `noelle-sr.jpg`, `luck-r.jpg`, `rem-ssr.jpg`, `emilia-sr.jpg`,
  `subaru-r.jpg`, `ram-r.jpg`, `goku-ur.jpg`, `vegeta-ssr.jpg`,
  `piccolo-sr.jpg`, `krillin-r.jpg`, `bulma-r.jpg`, `natsu-ssr.jpg`,
  `erza-sr.jpg`, `lucy-sr.jpg`, `gray-r.jpg`, `mikey-ssr.jpg`,
  `draken-sr.jpg`, `takemichi-r.jpg`, `chifuyu-r.jpg`, `giyu-sr.jpg`,
  `robin-sr.jpg`, `maki-sr.jpg`, `ubel-r.jpg` (25 file kartu) +
  `public/cards/banner-shonen-legends.jpg`,
  `public/cards/banner-unbound-heroes.jpg` (2 file banner);
  `assets-downloads/ASSETS.md` (tambah 27 entri, perbarui judul total
  menjadi 89 file).
- **Spesifikasi input/output:**
  - Input: daftar 25 karakter (Black Clover 4, Re:Zero 4, Dragon Ball 5,
    Fairy Tail 4, Tokyo Revengers 4, tambahan seri lama 4) + 2 visual
    banner dari tabel §2–§3.
  - Proses: sama seperti Langkah 1 (hirarki sumber §4 + checklist
    kelayakan + kualitas mengikuti rarity). Perhatian khusus: Rem/Ram
    (pilih versi maid sopan, bukan versi suggestif), Emilia (hindari art
    bikini/fanservice), Lucy (hindari art bikini/fanservice), Bulma (hindari
    art klasik yang suggestif), Subaru muda (hindari pose suggestif).
  - Banner: visual poster lebar ≥ 800 px — `banner-shonen-legends.jpg`
    menampilkan Naruto + Goku (key visual kedua seri), dan
    `banner-unbound-heroes.jpg` menampilkan Ichigo + Saitama + Gon + Asta
    (atau key visual yang mewakili keempatnya); judul banner di UI tetap
    terbaca di atas gambar (teks judul tidak boleh menjadi bagian dari
    gambar yang terpotong).
  - Output: 27 file JPG valid di `public/cards/` + 27 baris baru di
    `assets-downloads/ASSETS.md`.
- **Kriteria validasi:**
  - Sama seperti Langkah 1: 27/27 file JPEG valid, kartu portrait
    ≥ 500×700 px, banner lebar ≥ 800 px, ukuran 50 KB – 1,5 MB.
  - Contact sheet 27 gambar diperiksa visual oleh agen utama (karakter
    benar, SFW, kualitas sepadan rarity; banner terbaca dan representatif).
  - Total akhir `public/cards/` = **89 file** (43 lama + 46 baru); tidak ada
    file yatim dan tidak ada tabrakan nama file.

### 3. Backup DB Produksi + Seed Aditif (2 Banner & 44 Kartu)
- **File target:** `prisma/seed.ts` (Modifikasi).
- **Spesifikasi input/output:**
  - Sebelum seed: buat backup JSON data produksi Neon ke
    `workspace/exports/gacha-neon-backup-pre-v3.json` (pola yang sama seperti
    backup pra-migrasi v2) dan catat jumlah baris `UserCard`,
    `PityTracker`, `PullHistory` saat ini untuk perbandingan.
  - Tambah 2 entri ke `SEED_BANNERS` (ID, judul, `imageUrl`, `isActive:
    true`, `startDate`, `rateUpCardIds` sesuai §3) dan 44 entri ke
    `SEED_CARDS` (ID, nama, seri, rarity, `imageUrl` `/cards/<file>.jpg`,
    deskripsi, `isLimited` sesuai tabel §2). **Jangan ubah entri lama.**
  - Jalankan seed dengan `.env.local` dimuat ke shell terlebih dahulu
    (`set -a; . ./.env.local; set +a`, karena Prisma CLI tidak membaca
    `.env.local` sendiri), lalu `npx prisma db seed`.
  - Output: log seed menampilkan 5 banner aktif, 84 kartu, 420 relasi
    `BannerCard`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` lolos.
  - Setiap `imageUrl` baru di `prisma/seed.ts` terverifikasi eksis di
    `public/cards/` (tidak ada kartu yang menunjuk file yang tidak ada).
  - Verifikasi terhadap Neon live (lihat §6): `Card` = 84 (UR 12, SSR 20,
    SR 27, R 25); `Banner` aktif = 5; `BannerCard` = 84 per banner (total
    420); `UserCard`/`PityTracker`/`PullHistory` **sama persis** seperti
    sebelum seed; tidak ada `Card` dengan `imageUrl` di luar `/cards/%`.
  - Bila angka verifikasi tidak cocok, HENTIKAN dan laporkan — jangan lanjut
    ke langkah UI.

### 4. Beranda Dinamis + Showcase 5 Banner + Footer Global
- **File target:** `src/app/page.tsx`, `src/app/layout.tsx`.
- **Spesifikasi input/output:**
  - `src/app/page.tsx` (`HomeContent`):
    - Ganti hardcode "8 seri anime populer (Frieren, ...)" dengan data
      dinamis dari DB: ambil `prisma.card.findMany({ select: { series:
      true }, distinct: ["series"] })` (atau `groupBy`) di dalam
      `Promise.all` yang sudah ada, lalu tampilkan jumlah seri aktual
      (`{seriesCount} seri anime`) dan daftar nama seri (maksimal tampilkan
      seluruh 18 nama seri, dipisah koma, dalam teks yang sama).
    - Tambah section **"Banner Showcase"** di bawah grid hero (lebar penuh,
      di dalam `<main>` yang sama): grid responsif `grid-cols-2
      sm:grid-cols-3 lg:grid-cols-5` berisi 5 kartu banner — tiap kartu
      menampilkan gambar banner (`next/image`, `object-cover`), judul
      banner, nama kartu Rate Up, dan tautan "Summon di banner ini →" ke
      `/gacha`. Kartu memakai data `activeBanners` yang sudah diambil
      (tambah field Rate Up dari relasi `BannerCard` bila perlu — ambil
      `cards: { where: { isRateUp: true }, include: { card: true } }`).
    - Pertahankan fallback bila DB offline (judul default + jumlah banner
      default 3 → ubah default menjadi 5 hanya bila `activeBanners`
      kosong? Tidak — fallback tetap menampilkan data default lama
      (Frieren) sebagai pratinjau; jangan hardcode angka 5 di fallback).
  - `src/app/layout.tsx` (`RootLayout`):
    - Tambah `<footer>` global setelah `{children}` di dalam `<body>`:
      tautan Beranda / Gacha / Inventaris / Riwayat / Kebijakan Privasi
      (`/privacy`), teks "AnimeCard Gacha — fan project non-komersial.
      Seluruh karakter dan artwork adalah milik pemegang hak cipta
      masing-masing.", dan tahun 2026. Footer memakai gaya yang sama
      (slate-950, border-t white/10, teks slate-400, tautan hover putih).
    - Pastikan struktur `body` tetap `min-h-full flex flex-col` sehingga
      footer menempel di bawah pada halaman pendek.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Smoke test lokal: `/` menampilkan "18 seri anime", showcase 5 banner
    dengan gambar yang benar, dan footer tampil di semua halaman (cek `/`,
    `/gacha`, `/login`).
  - Cek visual desktop 1280×800 dan mobile 390×844: showcase tidak
    overflow horizontal; footer tidak menutupi konten.

### 5. Tab Banner 5 Buah + Strip Kartu Rate Up (BannerView)
- **File target:** `src/components/gacha/BannerView.tsx`.
- **Spesifikasi input/output:**
  - Tab pemilih banner: ubah grid dari `grid-cols-1 sm:grid-cols-3`
    menjadi `grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5`
    (5 tab muat 1 baris di desktop lebar, 2 kolom di tablet, 1 kolom di
    HP). Perbesar thumbnail tab dari 36 px menjadi `h-14 w-10` agar banner
    dapat dibedakan; pertahankan `role="tablist"`/`aria-selected` dan
    perilaku klik yang sudah ada (pilih banner + reset `statusMsg`).
  - Showcase banner: di bawah judul banner, tambah strip horizontal
    **"Kartu Rate Up Banner"** yang menampilkan **semua** kartu Rate Up
    banner aktif (bukan hanya `rateUpCards[0]`): tiap item berupa thumbnail
    kecil (`HoloCard` varian `grid` ukuran mini atau `next/image` 64×96
    dengan badge rarity) + nama; mengetuk item membuka `CardPreviewModal`
    yang sudah ada (gunakan state lokal `previewCard` + komponen
    `CardPreviewModal` yang sama seperti di `InventoryGrid`).
  - Teks "Total pool banner: {n} karakter" sudah dinamis
    (`activeBanner.cards.length`) — tidak diubah, tetapi verifikasi
    menampilkan **84** setelah seed Langkah 3.
  - Pertahankan sinkronisasi state `limitOverride`/`pityOverride` dengan
    props server (pola `base` yang sudah ada) karena `<Activity>`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Cek visual `/gacha` desktop 1280×800: 5 tab dalam 1 baris rapi, strip
    Rate Up menampilkan 2 kartu (banner Frieren) / 4 kartu (banner
    Unbound Heroes) dengan benar.
  - Cek visual mobile 390×844 (emulasi touch): tab tersusun 1 kolom tanpa
    overflow; ketuk thumbnail Rate Up membuka `CardPreviewModal` dengan
    tilt + flip yang berfungsi.

### 6. Modal Drop Rate: Collapse per Rarity + Pencarian (BannerView)
- **File target:** `src/components/gacha/BannerView.tsx`.
- **Spesifikasi input/output:**
  - Bagian "Daftar Kartu Banner" di modal Detail Drop Rate diubah dari
    daftar datar 84 kartu menjadi **4 grup collapse** (satu per rarity:
    UR, SSR, SR, R) memakai elemen `<details>`/`<summary>` bawaan HTML
    (tanpa library baru; grup UR terbuka secara default, grup lain
    tertutup) — tiap grup menampilkan jumlah kartu dan daftar yang sama
    seperti sekarang (nama + badge rarity + "★ Rate Up").
  - Tambah kotak pencarian di atas daftar (state lokal `cardSearch`):
    memfilter kartu berdasarkan nama atau seri (case-insensitive,
    Bahasa Indonesia); bila pencarian aktif, semua grup yang punya hasil
    terbuka otomatis dan menampilkan hanya kartu yang cocok; bila tidak ada
    hasil, tampilkan teks "Tidak ada kartu yang cocok dengan pencarian."
  - Pertahankan seluruh isi modal lainnya (rate, pity, konversi duplikat,
    streak) tanpa perubahan.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji manual di `/gacha` (desktop + mobile): modal terbuka dengan grup UR
    terbuka dan 3 grup lain tertutup; ketik "naruto" di pencarian →
    menampilkan kartu Naruto saja; hapus pencarian → kembali ke tampilan
    grup collapse.
  - Tidak ada scroll horizontal di dalam modal pada viewport 390 px.

### 7. Inventaris — Mode Katalog + Progres per Seri
- **File target:** `src/app/inventory/page.tsx`,
  `src/components/gacha/InventoryGrid.tsx`.
- **Spesifikasi input/output:**
  - `src/app/inventory/page.tsx` (`InventoryContent`):
    - Tambah query `prisma.card.findMany({ orderBy: { name: "asc" } })`
      ke dalam `Promise.all` yang sudah ada (ambil seluruh katalog: `id`,
      `name`, `series`, `rarity`, `imageUrl`, `description`,
      `isLimited`). Teruskan ke `InventoryGrid` sebagai prop baru
      `catalog: CatalogCard[]` dan `ownedQuantities: Record<string, number>`
      (dibangun dari `userCards`: `cardId → quantity`).
    - Tetap di dalam `<Suspense>`; jangan tambah `export const dynamic`.
  - `src/components/gacha/InventoryGrid.tsx`:
    - Tambah toggle tampilan **"Koleksiku" | "Katalog (84)"** (state lokal
      `view`, sinkronkan dengan props bila props berubah — pola yang sama
      seperti `BannerView` untuk kompatibilitas `<Activity>`).
    - Mode **Katalog**: grid menampilkan seluruh 84 kartu katalog; kartu
      yang dimiliki tampil normal (dengan badge `xN`), kartu yang belum
      dimiliki tampil `grayscale opacity-50` + badge "Belum Dimiliki";
      mengetuk kartu mana pun tetap membuka `CardPreviewModal`.
    - Tambah panel **"Progres per Seri"** (collapsible `<details>`,
      terbuka secara default hanya bila katalog < 100% — atau selalu
      tertutup agar ringkas; pilih: tertutup secara default): tiap baris
      menampilkan nama seri, `X / Y` kartu unik, dan progress bar kecil.
      Data dihitung dari `catalog` + `ownedQuantities` (client-side,
      `useMemo`).
    - Filter Rarity & Series yang sudah ada tetap berlaku di kedua mode
      (filter diterapkan pada daftar yang sedang ditampilkan).
    - Pertahankan perilaku mode "Koleksiku" yang sudah ada (termasuk empty
      state, kecuali perbaikan Langkah 8).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji manual `/inventory` (akun dengan sebagian koleksi): mode Koleksiku
    menampilkan hanya kartu dimiliki; mode Katalog menampilkan 84 kartu
    dengan yang belum dimiliki grayscale; progres per seri cocok dengan
    hitungan manual (mis. Frieren 5/6 bila 1 belum dimiliki); filter Rarity
    + Series bekerja di kedua mode.
  - Cek visual mobile 390×844: toggle mudah diketuk (≥ 44 px), grid tidak
    overflow.

### 8. Inventaris — Sortir + Hapus Hardcode "40 Karakter"
- **File target:** `src/components/gacha/InventoryGrid.tsx`,
  `src/app/inventory/page.tsx` (hanya tambah field `obtainedAt` pada DTO).
- **Spesifikasi input/output:**
  - `src/app/inventory/page.tsx`: tambah `obtainedAt: uc.obtainedAt.toISOString()`
    pada pemetaan `items` dan tambah `obtainedAt: string` pada interface
    `InventoryItem` di `InventoryGrid.tsx`.
  - `src/components/gacha/InventoryGrid.tsx`:
    - Hapus hardcode "mengoleksi **40 karakter** anime HD!" di empty state
      → ganti menjadi `mengoleksi {totalCatalogCards} karakter anime HD!`
      (prop `totalCatalogCards` sudah diterima).
    - Tambah kontrol sortir (select, di samping filter yang sudah ada)
      dengan opsi: **Rarity (UR → R)** (default, perilaku saat ini),
      **Terbaru** (`obtainedAt` desc), **Nama A–Z** (`localeCompare`
      Bahasa Indonesia), **Jumlah Terbanyak** (`quantity` desc). Sortir
      diterapkan client-side (`useMemo`) pada `filteredItems`.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji manual `/inventory`: keempat opsi sortir mengubah urutan grid
    sesuai definisinya; empty state (akun tanpa kartu) menampilkan angka
    katalog dinamis (84).

### 9. Riwayat — Statistik SR + Distribusi Rarity + Kartu Unik
- **File target:** `src/app/history/page.tsx`,
  `src/components/gacha/PullHistoryList.tsx`.
- **Spesifikasi input/output:**
  - `src/app/history/page.tsx` (`HistoryContent`):
    - Tambah 2 query ke dalam `Promise.all` yang sudah ada:
      `prisma.pullHistory.count({ where: { userId, rarity: Rarity.SR } })`
      dan jumlah kartu unik yang pernah diperoleh:
      `prisma.pullHistory.findMany({ where: { userId }, select: { cardId:
      true }, distinct: ["cardId"] })` lalu ambil `.length`.
    - Teruskan ke `PullHistoryList` melalui prop `stats` yang diperluas:
      `{ totalPulls, urCount, ssrCount, srCount, uniqueCards }`.
  - `src/components/gacha/PullHistoryList.tsx`:
    - Ubah grid statistik dari 3 kolom menjadi 4 kolom
      (`grid-cols-2 sm:grid-cols-4`): Total Pull, UR, SSR, **SR**.
    - Tambah baris **distribusi rarity** di bawah statistik: 4 bar
      horizontal (UR/SSR/SR/R) dengan persentase dari `totalPulls`
      (hitung dari `stats` + total R = `totalPulls - ur - ssr - sr`;
      bila `totalPulls === 0`, tampilkan 0%).
    - Tambah teks ringkas "Kartu unik pernah diperoleh: **X / 84**"
      (angka 84 dari `totalCatalogCards` — teruskan sebagai prop baru dari
      page, jangan hardcode).
    - Pertahankan filter, paginasi, format WIB, dan preview modal yang
      sudah ada.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji manual `/history`: angka SR dan kartu unik cocok dengan query
    langsung ke DB; bar distribusi berjumlah 100% (pembulatan ±1% dapat
    diterima); tampilan 390 px tidak overflow (statistik 2 kolom di HP).

### 10. Summon — Urutan Reveal dari Rarity Terendah ke Tertinggi
- **File target:** `src/components/gacha/SummonAnimation.tsx`.
- **Spesifikasi input/output:**
  - Di dalam `SummonAnimation`, buat salinan terurut untuk fase reveal:
    `revealOrder = [...cards].sort((a, b) => RARITY_RANK[a.rarity] -
    RARITY_RANK[b.rarity])` (R → SR → SSR → UR; stabil untuk rarity yang
    sama — pertahankan urutan pull asli di dalam rarity yang sama). Fase
    `reveal` memakai `revealOrder[revealIndex]`; fase `summary` tetap
    memakai `cards` (urutan pull asli) agar ringkasan konversi dan urutan
    kronologis tidak berubah.
  - Indikator "Kartu X / N" pada fase reveal tetap menghitung terhadap
    jumlah kartu yang terungkap (bukan posisi di array asli).
  - Jangan ubah aura (tetap memakai rarity tertinggi dari seluruh batch),
    tombol Skip/Next, Bagikan UR/SSR, atau ringkasan konversi.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji manual (akun test / pull lokal): pada 10-pull yang berisi UR,
    kartu UR terungkap terakhir; pada 10-pull tanpa UR, SSR terungkap
    terakhir; ringkasan menampilkan urutan pull asli.

### 11. Foil SSR — Border Emas Beranimasi (HoloCard + CSS)
- **File target:** `src/components/gacha/HoloCard.tsx`,
  `src/app/globals.css`.
- **Spesifikasi input/output:**
  - `src/app/globals.css`: tambah keyframes `holo-gold-shift` (pola yang
    sama seperti `holo-prismatic-shift`, tetapi gradien emas:
    `#fbbf24 → #f59e0b → #fde68a → #f59e0b`) dan utilitas
    `.holo-gold-border { background-size: 240% 240%; animation:
    holo-gold-shift 5.5s ease-in-out infinite; }`, serta matikan animasinya
    di dalam `@media (prefers-reduced-motion: reduce)` (tambahkan ke aturan
    yang sudah ada).
  - `src/components/gacha/HoloCard.tsx`: untuk `rarity === "SSR"`,
    tampilkan border emas beranimasi dengan pola yang sama seperti border
    prismatik UR (lapisan `absolute inset-0` + inner `bg-slate-950`),
    tetapi memakai class `holo-gold-border` dan gradien emas; UR tetap
    memakai `holo-prismatic-border` tanpa perubahan; R/SR tidak berubah.
  - Jaga agar border tidak menutupi badge/frame yang sudah ada (lapisan
    border berada di bawah konten artwork, seperti pada UR).
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Cek visual `/inventory` dan `/gacha`: kartu SSR kini punya kilau emas
    beranimasi yang terlihat berbeda dari SR (ungu statis) dan UR
    (prismatik warna-warni); dengan `prefers-reduced-motion: reduce`,
    animasi berhenti tetapi frame emas tetap terlihat.

### 12. Preview Modal — Tombol "Lihat di Inventaris" + Fokus Otomatis
- **File target:** `src/components/gacha/CardPreviewModal.tsx`.
- **Spesifikasi input/output:**
  - Tambah tombol **"Lihat di Inventaris"** (ikon `Layers` dari
    `lucide-react`, gaya tombol sekunder seperti tombol "Balik Kartu")
    di samping tombol Balik/Bagikan/Tutup; tombol ini berupa `Link`
    `next/link` ke `/inventory` (menutup modal tidak diperlukan karena
    navigasi akan meng-unmount modal; pastikan tidak ada error saat
    navigasi dari dalam modal).
  - Fokus otomatis: saat `CardPreviewDialogBody` ter-mount, arahkan fokus
    ke tombol "Tutup" (pakai `useRef` + `useEffect`, tanpa library baru).
    Pertahankan dukungan `Escape` dan penguncian scroll body yang sudah ada.
- **Kriteria validasi:**
  - `npx tsc --noEmit` dan `npm run lint` lolos.
  - Uji manual: buka preview dari `/inventory` dan `/history`, tekan
    "Lihat di Inventaris" → berpindah ke `/inventory` tanpa error;
    saat modal dibuka, fokus keyboard berada di tombol Tutup (uji dengan
    Tab).

### 13. Pembaruan README & Verifikasi Teks Statis
- **File target:** `README.md`.
- **Spesifikasi input/output:**
  - Perbarui "40 Karakter HD (8 Seri) & 3 Banner Aktif" → "84 Karakter HD
    (18 Seri) & 5 Banner Aktif"; perbarui "`X / 40 Kartu Unik`" → "`X / 84
    Kartu Unik`"; perbarui daftar fitur dengan yang baru di v3 (mode
    Katalog inventaris, showcase 5 banner di beranda, statistik riwayat
    lengkap, urutan reveal summon, foil SSR beranimasi).
  - Lakukan pencarian menyeluruh (`grep -rn "40 \|8 seri\|3 Banner\|3 banner"`)
    di `src/` dan `README.md` untuk memastikan tidak ada lagi angka v2
    yang tertinggal di teks yang terlihat pengguna (kecuali angka mekanik
    v2 seperti limit 100, pity 120/150 — itu memang tidak berubah).
- **Kriteria validasi:**
  - Tidak ada lagi kemunculan "40 karakter", "8 seri", atau "3 Banner"
    di teks pengguna (hasil `grep` dicatat di laporan selesai).
  - `npx tsc --noEmit` dan `npm run lint` lolos (tidak ada perubahan kode
    pada langkah ini, tetapi verifikasi tetap dijalankan sebagai pengaman).

### 14. Verifikasi Akhir, Push GitHub & Deploy Vercel
- **File target:** (tidak ada file baru — verifikasi + publikasi).
- **Spesifikasi input/output:**
  - Jalankan berurutan dan catat output tiap perintah:
    1. `npx tsc --noEmit` (wajib lolos).
    2. `npm run lint` (wajib lolos tanpa warning unused import).
    3. `npm run build` (wajib lolos; periksa daftar rute hasil build:
       `/`, `/gacha`, `/inventory`, `/history`, `/login`, `/privacy`).
    4. Smoke test lokal (`npm run start` + `curl`): `/`, `/gacha`,
       `/login`, `/inventory`, `/history` mengembalikan HTTP 200; 3 gambar
       sampel baru (1 UR, 1 SSR, 1 R) mengembalikan HTTP 200.
    5. Skrip verifikasi aset final (Python PIL / `file`): 89/89 file di
       `public/cards/` valid; 84 kartu portrait ≥ 500×700 px; 5 banner
       lebar ≥ 800 px; ukuran 50 KB – 1,5 MB; tidak ada file yatim.
    6. Verifikasi DB live (ulang §6): `Card` = 84, `Banner` aktif = 5,
       `BannerCard` = 420, `UserCard`/`PityTracker`/`PullHistory` tidak
       berubah dari pra-seed.
    7. Cek visual dengan Playwright/Chromium (desktop 1280×800 + mobile
       sentuh 390×844): beranda (showcase 5 banner + footer), `/gacha`
       (5 tab + strip Rate Up + modal drop rate dengan pencarian),
       `/inventory` (toggle Katalog + progres per seri + sortir),
       `/history` (statistik 4 kolom + distribusi), summon (reveal
       terurut — bila memungkinkan dengan akun test), preview modal
       (tilt sentuh + flip + tombol inventaris). Kriteria: tanpa overflow
       horizontal, tanpa console error, tanpa page error, tanpa request
       gagal.
  - Push ke GitHub (`Kaisen-7/gacha-kartu-anime`, branch `main`) dengan
    pola yang sama seperti v2: gambar biner via upload GitHub web UI
    (46 file) + file teks via snapshot (file `.ts`/`.tsx`/`.css`/`.md`
    yang diubah). Perbarui record sinkronisasi
    `workspace/gacha-kartu-anime.muse-github-snapshot-sync.json`.
    (Catatan: push dilakukan **setelah Master menyetujui** hasil
    verifikasi lokal, seperti pada v2.)
  - Deploy otomatis Vercel, lalu verifikasi produksi:
    `https://gacha-kartu-anime.vercel.app/` memuat copy "84 Karakter" dan
    "18 seri"; `/gacha` memuat 5 banner; `/inventory` dan `/history`
    mengembalikan 200 (tamu diarahkan ke `/login`); 3 gambar baru
    mengembalikan 200.
- **Kriteria validasi:**
  - Seluruh perintah 1–7 di atas lolos dan hasilnya dicatat di laporan
    selesai Executor.
  - Produksi terverifikasi memuat konten v3; bila ada yang gagal, HENTIKAN
    dan laporkan (jangan ulangi push yang gagal tanpa diagnosis).

---

## Di Luar Cakupan v3 (Tidak Dikerjakan — Catatan untuk Masa Depan)

- **Tidak ada perubahan rate/pity/konversi/streak/limit harian** (beku v2).
- **Tidak ada rate limit endpoint pull** (mis. Upstash Redis), **rotasi
  banner/event terbatas**, atau **leaderboard koleksi** — ketiganya sudah
  dicatat sebagai saran fase berikutnya sejak v2 dan tetap menunggu
  persetujuan terpisah.
- **Tidak ada penanda BARU/duplikat di riwayat pull** — memerlukan kolom baru
  di `PullHistory` (perubahan skema); bila Master menginginkannya, ajukan
  sebagai rencana terpisah.
- **Tidak ada Cloudflare R2** untuk hosting gambar (gambar tetap di
  `public/cards/`).
- **Tidak ada perubahan sistem autentikasi/OAuth** (sudah In Production
  sejak 2026-12-10).
- **Tidak ada penggantian 9 gambar audit v2** — pekerjaan itu milik agen
  paralel dengan nama file yang sama; v3 hanya memastikan tidak ada tabrakan
  nama file dan cek visual akhir menunggu penggantian tersebut selesai.
