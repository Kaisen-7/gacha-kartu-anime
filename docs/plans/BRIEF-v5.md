# Brief — v5: Fitur Referensi yang Cocok (tanpa Card Battle)

Perintah Master 2026-12-11 13:19 WIB: "Tambahkan fitur yang menurut mu cocok kecuali card battle".
Status: brief untuk Planner (Ai Hayasaka) — susun PLAN-v5.md; eksekusi oleh Executor HANYA setelah Master menyetujui rencana.

## 1. Latar Belakang

Riset referensi GitHub 2026-12-11 13:08–13:10 WIB (GachAnime, Genshin Wish Simulator, HSR Warp Simulator, Fable, Anime-Card-Gacha-Battle, KamiGacha) menghasilkan daftar fitur dengan penilaian kecocokan. Master meminta implementasi fitur yang dinilai COCOK, dengan pengecualian eksplisit: **Card Battle TIDAK termasuk**.

Aplikasi saat ini (v4 + UI polish, live): Next.js 16, Prisma/Neon, Google OAuth, 120 kartu, 25 seri, 7 banner, limit 100 pull/hari, pity 120/150 + 50/50, konversi duplikat, misi harian + 9 achievement, leaderboard, showcase publik opt-in, rate limit, BGM/SFX, mode katalog, riwayat, tombol Bagikan UR/SSR, streak.

## 2. Fitur yang Diimplementasikan (6 fitur)

### F1 — Pencarian kartu (referensi: Fable `/character`, `/search`)
- Input pencarian di Inventaris / mode Katalog: cari kartu berdasarkan nama karakter atau nama seri.
- Hasil tersaring langsung (client-side atas data katalog yang sudah dimuat), tetap menghormati mode Katalog (yang belum dimiliki grayscale + badge "Belum Dimiliki").
- Cakupan: halaman `/inventory` (grid + katalog). Opsional bila murah: pencarian juga di halaman beranda showcase — Planner yang menilai.
- Kriteria: pencarian case-insensitive, mendukung sebagian nama; kosong = tampilkan semua; tidak ada perubahan data.

### F2 — Unduh hasil pull sebagai gambar (referensi: HSR Warp Simulator "screenshot & download wish result")
- Setelah summon selesai, tombol "Unduh Gambar" pada ringkasan hasil pull: menghasilkan 1 gambar (PNG/JPG) berisi kartu-kartu hasil pull beserta nama dan rarity.
- Implementasi TANPA library eksternal baru (aturan keras Executor: jangan tambah library tanpa instruksi eksplisit) — mis. render via Canvas API. Planner yang menetapkan pendekatan teknisnya.
- Kriteria: gambar terbaca jelas di mobile dan desktop, memuat branding "AnimeCard Gacha" + tanggal pull (WIB), tidak menyertakan data sensitif (tanpa email).

### F3 — Tautan publik bagikan hasil pull (referensi: HSR Warp Simulator "link generator")
- Setiap hasil pull bisa dibagikan lewat tautan publik unik yang sulit ditebak (token), mis. `/pull/<token>`: halaman read-only menampilkan kartu-kartu hasil pull itu + nama tampilan pemilik.
- Sifat opt-in per pull (seperti showcase opt-in): tautan hanya dibuat saat pengguna menekan Bagikan; tanpa email, tanpa data akun lain.
- Kriteria: tautan hanya menampilkan pull itu (bukan seluruh koleksi); pengguna yang membuka tautan tanpa login tetap bisa melihat; token tidak berurutan.
- Keputusan Master (saat rencana disajikan): apakah tautan bisa dicabut (revoke) oleh pemilik atau berlaku selamanya.

### F4 — Wiki / halaman detail karakter (referensi: GachAnime "wiki page per character")
- Halaman detail per kartu, mis. `/cards/<id>`: gambar besar, nama, seri, rarity, deskripsi singkat, status kepemilikan pengguna yang login (dimiliki xN / belum dimiliki), dan statistik aman-privasi (mis. jumlah pemilik, tanpa nama/email).
- Sumber deskripsi: Planner mengusulkan — opsi: (a) deskripsi singkat Bahasa Indonesia yang ditulis di seed (120 kartu = pekerjaan konten), atau (b) deskripsi AniList (Bahasa Inggris, panjang). Rekomendasi awal: (a) singkat Bahasa Indonesia untuk kartu yang ditampilkan; Planner rincikan biayanya.
- Kriteria: halaman bisa dibuka tamu (tanpa login) untuk kartu apa pun; tautan dari kartu di inventaris/katalog dan dari hasil pull mengarah ke halaman ini.

### F5 — Animasi summon per rarity + tombol lewati (referensi: Genshin Wish Simulator "wish animation 4/5-star + skip")
- Perbaiki `SummonAnimation`: animasi reveal dibedakan per rarity (R/SR/SSR/UR makin meriah), plus tombol "Lewati" yang langsung menampilkan ringkasan hasil.
- Kriteria: animasi tetap menghormati `prefers-reduced-motion`; tombol lewati selalu terlihat selama animasi; tidak mengubah urutan reveal (terendah ke tertinggi) dan tidak mengubah hasil pull.

### F6 — Import AniList untuk ekspansi roster (referensi: GachAnime "AniList import")
- Skrip importer (mis. `scripts/import-anilist.ts`, dijalankan manual, BUKAN otomatis di server) yang mengambil data karakter dari AniList GraphQL API untuk seri yang dipilih Master, dan menghasilkan DAFTAR KANDIDAT (file seed draf) berisi nama, seri, dan URL gambar kandidat.
- TIDAK ada penambahan otomatis ke database produksi dan TIDAK ada pemakaian gambar otomatis: setiap kandidat wajib lolos audit kelayakan gambar Master (aturan gambar berlaku penuh) dan keputusan Master sebelum masuk seed produksi.
- Kriteria: importer berjalan dari VM/lokal, menghormati rate limit AniList, mendokumentasikan sumber tiap kandidat di `assets-downloads/ASSETS.md` saat kandidat disetujui.

## 3. Yang TIDAK Termasuk (sudah diputuskan)
- Card Battle (perintah eksplisit Master 13:19 WIB).
- Trading / jual-beli kartu (ditolak Master 2026-12-11 08:56 WIB, risiko penipuan).
- Shop / top-up / estimasi uang (fan project non-komersial).
- Reset inventaris (berbahaya), infinite gacha (bertentangan limit harian), upload gambar sendiri (bertentangan kurasi gambar).
- Shared pity antar banner (mengubah mekanik inti — butuh keputusan Master terpisah, tidak masuk v5).
- Multi-bahasa / i18n (effort besar, prioritas rendah).
- Booster timer, phonograph, community packs, admin panel gacha — dinilai "bisa dipertimbangkan", TIDAK masuk v5 kecuali Master memintanya.

## 4. Batasan
- TANPA perubahan mekanik gacha (rate, pity, limit harian, konversi duplikat, streak, 50/50).
- TANPA library eksternal baru tanpa instruksi eksplisit (aturan Executor).
- Aturan gambar Master berlaku penuh untuk gambar baru apa pun (analisis kelayakan dulu, kualitas mengikuti kelangkaan).
- Push/deploy HANYA setelah Master menyetujui hasil verifikasi lokal.

## 5. Yang Perlu Diputuskan Master (saat rencana disajikan)
1. F3: tautan bagikan hasil pull — bisa dicabut pemilik vs berlaku selamanya (rekomendasi Planner ditunggu).
2. F4: sumber deskripsi karakter — singkat Bahasa Indonesia di seed vs deskripsi AniList Bahasa Inggris.
3. F6: seri pertama yang diimpor dari AniList (Master pilih, atau Planner usulkan 2–3 seri yang belum ada di 25 seri saat ini).
4. Urutan prioritas bila waktu eksekusi terbatas (rekomendasi awal: F1 → F5 → F2 → F3 → F4 → F6).
