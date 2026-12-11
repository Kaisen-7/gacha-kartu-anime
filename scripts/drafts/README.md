# Draf Kandidat Roster AniList (`scripts/drafts/`)

Direktori ini menyimpan hasil draf kandidat karakter anime yang diambil secara manual dari **AniList GraphQL API** menggunakan skrip `scripts/import-anilist.ts`.

> **PENTING:** File di direktori ini **bukan** data produksi. Skrip importer **dilarang** mengubah database Neon, `prisma/seed.ts`, atau mengunduh gambar ke `public/cards/`.

## Cara Menjalankan Importer

Jalankan secara manual dari root repositori (menggunakan Node.js bawaan tanpa library eksternal):

```bash
node scripts/import-anilist.ts --series "Kaguya-sama: Love Is War" --limit 6
node scripts/import-anilist.ts --series "Vinland Saga" --limit 6
node scripts/import-anilist.ts --series "Steins;Gate" --limit 6
```

Parameter:
- `--series "<Judul Anime>"` (wajib): judul seri anime yang dicari di AniList.
- `--limit <N>` (opsional, default `8`, maks `25`): jumlah kandidat karakter terpopuler yang diambil.

Keluaran:
- `scripts/drafts/anilist-<slug>.json` — data terstruktur kandidat (usulan `id`, `name`, `series`, `proposedRarity`, URL gambar kandidat, sumber AniList, status duplikasi terhadap `prisma/seed.ts`, serta checklist audit Master).
- `scripts/drafts/anilist-<slug>.md` — tabel ringkasan Markdown siap tinjau oleh Master.

## Aturan Keras Kurasi Gambar Master

Sebelum kandidat mana pun boleh dipromosikan ke `prisma/seed.ts` dan disimpan ke `public/cards/`, **Master wajib meninjau & menyetujui** setiap gambar dengan kriteria mutlak berikut:

1. **SFW & Berpakaian Lengkap:** Seluruh gambar wajib aman untuk segala kalangan (SFW) dan karakter berpakaian sopan/lengkap.
2. **Tanpa Pengecualian di Bawah Umur:** Nol toleransi untuk konten tidak pantas, terutama karakter di bawah umur.
3. **Proporsi Frame:** Karakter wajib mengisi minimal **60% tinggi frame** agar tampil jelas pada rasio kartu 2:3 (`object-top`).
4. **Identitas Terverifikasi:** Gambar benar-benar menampilkan karakter yang sesuai dengan nama dan seri.
5. **Tanpa Watermark Besar:** Bebas watermark mencolok, teks promosi, atau artefak kompresi parah.
6. **Kualitas Mengikuti Rarity:** Kartu `UR` dan `SSR` memprioritaskan ilustrasi paling tajam dan ikonik.
7. **Format & Ukuran File:** JPEG valid berukuran antara **50 KB hingga 1,5 MB**.

## Alur Promosi ke Produksi (Manual Setelah Persetujuan Master)

1. Master meninjau tabel di `scripts/drafts/anilist-<slug>.md` dan memilih kandidat yang disetujui.
2. Gambar kandidat diunduh & dianalisis kelayakannya secara visual/teknis sesuai 7 kriteria di atas.
3. Sumber aset, lisensi/kredit, dan hasil audit dicatat di `assets-downloads/ASSETS.md`.
4. Hanya setelah disetujui Master, file JPEG final disalin ke `public/cards/` dan entri kartu ditambahkan ke `prisma/seed.ts` + banner terkait.
