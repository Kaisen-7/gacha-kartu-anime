# Brief v3 — Ekspansi Roster + Perbaikan UI (Gacha Kartu Anime)

Perintah Master 2026-12-10 19:53 WIB: tambahkan kartu anime lainnya sebanyak-banyaknya agar lebih bervariasi, dan perbagus kembali UI-nya.

## Konteks saat ini (v2, live)

- Proyek: `workspace/gacha-kartu-anime/` (Next.js 16, Prisma, Better Auth, Neon Postgres).
- Roster v2: 40 kartu, 8 seri (Frieren, Jujutsu Kaisen, Attack on Titan, Demon Slayer,
  One Piece, Solo Leveling, Chainsaw Man, Spy x Family), 3 banner aktif.
- Mekanik v2 (JANGAN diubah tanpa instruksi): limit 100 pull/hari reset 00:00 WIB,
  konversi duplikat R+20/SR+100/SSR+500/UR+1500 poin (100 poin = 1 bonus pull),
  rate UR 0,3% / SSR 1,5% / SR 8,2% / R 90%, soft pity 120, hard pity 150, 50/50 tetap,
  garansi min 1 SR+ per 10-pull, streak +2 s/d +10 bonus pull/hari.
- Rencana v2: `PLAN-v2.md`. Seed: `prisma/seed.ts`. Manifest gambar:
  `assets-downloads/ASSETS.md`.

## Pekerjaan paralel yang sedang berjalan (jangan bentrok)

- 9 gambar kartu sedang diganti (agen lain, file yang sama ditimpa, nama file tidak berubah):
  anya-r.jpg, armin-r.jpg, fern-ssr.jpg, nezuko-sr.jpg, yor-ssr.jpg, nami-sr.jpg,
  yuji-r.jpg, igris-ssr.jpg, eren-sr.jpg.
- Kartu baru v3 WAJIB memakai nama file baru (tidak menabrak 9 file di atas maupun
  43 file yang sudah ada di `public/cards/`).

## Aturan gambar Master (berlaku penuh, 2026-12-10)

- Gambar WAJIB diunduh dari internet, TIDAK BOLEH dibuat/digenerate dengan AI.
- Setiap gambar WAJIB dianalisis kelayakannya SEBELUM dipakai: tidak eksplisit/suggestif;
  karakter di bawah umur tidak boleh dalam pakaian renang/pakaian dalam atau pose
  suggestif; gambar terlalu gelap, buram, atau karakter terlalu kecil tidak layak.
- Kualitas mengikuti kelangkaan: UR/SSR memakai art paling bagus dan detail, lalu SR,
  lalu R. Rencana harus mencantumkan kriteria seleksi ini per rarity.
- Kriteria teknis: JPG valid, portrait, lebar min 500 px, tinggi min 700 px,
  50 KB–1,5 MB. Sumber dicatat di `assets-downloads/ASSETS.md`.

## Tugas Planner: susun PLAN-v3.md

1. Analisis dulu struktur repo saat ini: `prisma/seed.ts` (distribusi kartu/banner/rarity),
   `src/app/` (home, gacha, inventory, history, login), komponen kartu (`HoloCard`,
   `CardPreviewModal`, `BannerView`), dan `public/cards/` yang sudah ada.
2. Usulkan ekspansi roster yang konkret:
   - Seri baru yang ditambahkan (prioritaskan seri populer yang art-nya mudah didapat
     dan aman, mis. Naruto, Bleach, One Punch Man, Death Note, Hunter x Hunter,
     Black Clover, Re:Zero, Tokyo Revengers, Dragon Ball, Fairy Tail — pilih dan beri
     alasan, bukan sekadar daftar).
   - Target jumlah total kartu (dari 40 sekarang) dengan alasan yang masuk akal
     (waktu sourcing gambar, keseimbangan drop rate, ukuran repo).
   - Daftar karakter baru per seri dengan rarity masing-masing (UR/SSR/SR/R) dan
     alasan rarity-nya (popularitas/ikonik karakter).
   - Rencana banner: banner baru atau kartu baru masuk ke banner yang ada —
     jelaskan dan jaga keseimbangan rate per banner.
   - JANGAN ubah rate dasar/pity/konversi v2.
3. Usulkan perbaikan UI yang konkret (bukan "perbagus" secara umum):
   - Analisis dulu UI saat ini per halaman dan sebutkan kekurangan yang ditemukan.
   - Daftar perbaikan terprioritaskan, mis. hero beranda, showcase banner, frame/foil
     kartu per rarity, progress koleksi, filter inventory, polish history, navigasi
     mobile, loading/empty state, aksesibilitas. Tiap item: apa yang diubah, file
     yang terdampak, dan kenapa.
   - Tetap jaga: mobile touch-first (tilt sentuh, tap flip), `prefers-reduced-motion`,
     tidak ada library eksternal baru tanpa alasan kuat.
4. Strategi data & migrasi: seed aditif (upsert kartu baru saja, TANPA reset user,
   koleksi, pity, dan riwayat yang sudah ada). Jelaskan cara verifikasi data setelah seed.
5. Langkah eksekusi atomik (maks 1-3 file per langkah), urutan yang benar
   (gambar dulu → seed → UI → verifikasi), plus bukti verifikasi tiap tahap
   (tsc, lint, build, cek visual desktop + mobile, cek database live).
6. Tulis hasilnya sebagai `workspace/gacha-kartu-anime/PLAN-v3.md` mengikuti format
   rencana yang sama seperti `PLAN-v2.md` (baca file itu dulu sebagai acuan format).

## Batasan peran

- Hanya menulis file rencana `PLAN-v3.md`. JANGAN menulis blok kode implementasi
  lengkap dan JANGAN memodifikasi file kode, seed, atau gambar apa pun.
- Rencana ini akan diajukan ke Master untuk disetujui sebelum Executor menjalankannya.
