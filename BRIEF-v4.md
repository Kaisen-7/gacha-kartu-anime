# Brief — Pengembangan Lanjutan Website Gacha (v4)

Perintah Master 2026-12-11 08:56 WIB: setuju semua saran pengembangan kecuali fitur trading.
Status: brief untuk Planner (Ai Hayasaka) — susun PLAN-v4.md; eksekusi oleh Executor (Eiai Nano) HANYA setelah Master menyetujui rencana.

## 1. Latar Belakang

Website Gacha Kartu Anime sudah live v3 + sound effect (2026-12-10):
- 84 kartu, 18 seri, 5 banner aktif, limit harian 100 pull, konversi duplikat, pity (soft 120 / hard 150), streak harian, riwayat pull, mode Katalog inventaris, tombol bagikan UR/SSR, sound effect Web Audio API + tombol mute.
- Database Neon live; data pengguna utuh (jangan reset).
- Repo: Kaisen-7/gacha-kartu-anime; produksi: https://gacha-kartu-anime.vercel.app.

## 2. Fitur yang Disetujui Master (8 fitur)

1. **Banner event terbatas + rotasi** — banner khusus berdurasi terbatas (mis. 1 minggu / 1 bulan) dengan kartu eksklusif, lalu berganti. Memakai sistem banner yang sudah ada.
2. **Musik latar (BGM)** — musik loop tenang di beranda/gacha, memakai tombol mute yang sudah ada (satu kontrol untuk BGM + SFX). Tanpa file audio besar; prioritaskan sintesis/loop ringan atau file kecil berlisensi bebas bila perlu.
3. **Pengingat reset harian** — hitung mundur ke reset 00:00 WIB + pengingat memakai limit harian sebelum hangus.
4. **Misi harian & achievement** — misi harian (mis. pull 10 kali) dan achievement jangka panjang (mis. koleksi 10 SSR) dengan hadiah bonus pull. Hadiah harus seimbang dengan ekonomi v2/v3 (return maks ~0,50 pull per pull).
5. **Leaderboard koleksi** — peringkat pemain berdasarkan kartu unik / UR / SSR. Perlu diputuskan: publik untuk semua user atau anonim (tampilkan nama atau inisial).
6. **Profil publik / showcase** — halaman koleksi yang bisa dibagikan (kartu favorit yang dipajang). Perlu diputuskan: opt-in atau default publik.
7. **Tambah kartu v4** — roster 84 → 120+ kartu dengan seri baru, memakai jalur yang sama seperti v3 (download gambar dari internet, seed aditif, tanpa reset data, tanpa perubahan schema).
8. **Rate limit endpoint pull** — pelindung endpoint pull dari penyalahgunaan bot (mis. Upstash Redis atau solusi ringan setara). Tidak mengubah perilaku pemain normal.

## 3. Yang TIDAK Dikerjakan

- **Trading antar pemain** — Master menolak fitur ini (risiko penipuan). Jangan dimasukkan ke rencana v4 dalam bentuk apa pun.

## 4. Batasan yang Berlaku

- Seed bersifat aditif; tanpa reset user, koleksi, pity, atau riwayat; backup Neon dulu sebelum seed/migrasi.
- Aturan gambar Master berlaku penuh: analisis kelayakan dulu sebelum dipakai, kualitas mengikuti kelangkaan, download dari internet (bukan generate); pengecualian dada telanjang hanya untuk karakter laki-laki yang baju default-nya memang terbuka dan kualitasnya bagus/epik.
- Aturan suara: Web Audio API, tanpa library baru kecuali dijustifikasi; satu tombol mute mengontrol semua suara.
- Mekanik v2/v3 (limit, pity, konversi, streak) tidak diubah kecuali rencana menyatakan sebaliknya dengan alasan.
- Push/deploy HANYA setelah Master menyetujui hasil verifikasi lokal.

## 5. Yang Perlu Diputuskan Master (sebelum / saat rencana)

1. Urutan pengerjaan 8 fitur (Planner boleh mengusulkan urutan).
2. Leaderboard: tampilkan nama lengkap user atau anonim/inisial.
3. Profil publik: opt-in atau default publik.
4. Target jumlah kartu v4 (mis. 120) dan seri baru yang diusulkan.
5. BGM: sintesis Web Audio API saja atau file audio kecil (bila file, dari mana dan lisensinya).
6. Rate limit: Upstash Redis atau solusi lain (perlu akun/layanan baru?).
