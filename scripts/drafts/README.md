# Draf Kandidat Roster AniList (`scripts/drafts/`)

Direktori ini menyimpan hasil draf kandidat karakter anime yang diambil secara manual dari **AniList GraphQL API** menggunakan skrip `scripts/import-anilist.ts`, serta panduan promosinya ke `prisma/seed.ts` melalui `scripts/promote-draft.ts`.

> **PENTING:** File di direktori ini **bukan** data produksi. `scripts/import-anilist.ts` tidak pernah menyentuh database, `prisma/seed.ts`, atau `public/cards/`. Promosi ke `prisma/seed.ts` hanya terjadi bila Master secara eksplisit menjalankan `scripts/promote-draft.ts --apply` setelah seluruh audit lulus.

---

## Alur Lengkap Promosi Draf ke Produksi

### Tahap 1 — Import Draf Lokal (Koneksi Lokal Master)

Jalankan importer dari root repositori pada koneksi lokal/residensial (Node.js bawaan, tanpa library tambahan):

```bash
node scripts/import-anilist.ts --series "Kaguya-sama: Love Is War" --limit 6
node scripts/import-anilist.ts --series "Vinland Saga" --limit 6
node scripts/import-anilist.ts --series "Steins;Gate" --limit 6
```

Parameter:
- `--series "<Judul Anime>"` (wajib): judul seri anime yang dicari di AniList.
- `--limit <N>` (opsional, default `8`, maks `25`): jumlah kandidat karakter terpopuler yang diambil.

Keluaran:
- `scripts/drafts/anilist-<slug>.json` — data terstruktur kandidat (`proposedId`, `name`, `series`, `proposedRarity`, URL referensi AniList, status duplikasi, serta `masterAuditChecklist`).
- `scripts/drafts/anilist-<slug>.md` — tabel ringkasan Markdown siap tinjau oleh Master.

---

### Tahap 2 — Audit Gambar Manual & Kurasi Master

Tinjau tabel di `scripts/drafts/anilist-<slug>.md`, unduh gambar final dari sumber publik terpercaya (mis. Safebooru `rating:safe`, Fandom Wiki resmi, key visual resmi), dan simpan sebagai JPEG di `public/cards/<nama-file>.jpg` (konvensi default: `proposedId` tanpa prefix `card-`, mis. `card-kaguya-ur` → `public/cards/kaguya-ur.jpg`).

Setiap gambar **wajib** lulus seluruh 9 kriteria mutlak berikut:

1. **`sfwAndFullyClothed`:** SFW, tidak eksplisit/suggestif, dan karakter berpakaian sopan/lengkap.
2. **`noMinorException`:** Bukan karakter di bawah umur dalam pakaian renang, pakaian dalam, atau pose suggestif (nol pengecualian).
3. **`characterHeightAtLeast60Pct`:** Karakter mengisi minimal **60% tinggi frame** agar tampil jelas pada rasio kartu 2:3 (`object-top`).
4. **`identityVerified`:** Gambar benar-benar menampilkan karakter yang sesuai dengan nama dan seri.
5. **`noLargeWatermark`:** Bebas watermark mencolok, teks promosi, atau artefak kompresi parah.
6. **`qualityMatchesRarity`:** Kualitas ilustrasi sepadan dengan rarity (`UR` dan `SSR` memprioritaskan ilustrasi paling tajam dan ikonik).
7. **`notAiGenerated`:** Bukan gambar buatan AI — sumber asli terverifikasi.
8. **`validJpeg50KbTo1_5Mb`:** File JPEG valid (header `FF D8 FF`) dengan ukuran **50 KB hingga 1,5 MB**.
9. **`recordedInAssetsMd`:** Nama file (`public/cards/<nama-file>.jpg`), dimensi, halaman sumber, URL gambar, dan pemegang hak cipta telah dicatat di `assets-downloads/ASSETS.md`.

---

### Tahap 3 — Catat Aset & Tandai Persetujuan di File Draf JSON

1. Tambahkan baris aset baru ke tabel di `assets-downloads/ASSETS.md` dengan path `public/cards/<nama-file>.jpg`.
2. Edit `scripts/drafts/anilist-<slug>.json` untuk kandidat yang disetujui:
   - Tambahkan `"approved": true` pada kandidat yang ingin dipromosikan (kandidat lain dengan `"approved": false` atau tanpa flag akan dilewati otomatis).
   - Opsional: tambahkan `"imageFile"` bila nama file di `public/cards/` berbeda dari default `<proposedId tanpa card->.jpg`, serta `"description"`, `"isLimited"`, atau `"exclusiveToBannerIds"`.
   - Ubah seluruh 9 flag `masterAuditChecklist` menjadi `true` (termasuk `"notAiGenerated": true`).

Contoh potongan kandidat siap promosi:

```json
{
  "approved": true,
  "proposedId": "card-kaguya-ur",
  "name": "Kaguya Shinomiya",
  "series": "Kaguya-sama: Love Is War",
  "proposedRarity": "UR",
  "imageFile": "kaguya-ur.jpg",
  "description": "Wakil ketua OSIS Akademi Shuchiin yang jenius namun selalu gengsi mengakui perasaannya.",
  "isLimited": false,
  "masterAuditChecklist": {
    "sfwAndFullyClothed": true,
    "noMinorException": true,
    "characterHeightAtLeast60Pct": true,
    "identityVerified": true,
    "noLargeWatermark": true,
    "qualityMatchesRarity": true,
    "notAiGenerated": true,
    "validJpeg50KbTo1_5Mb": true,
    "recordedInAssetsMd": true
  }
}
```

---

### Tahap 4 — Validasi Dry-Run (Wajib Sebelum Apply)

Mode default `scripts/promote-draft.ts` adalah `--dry-run` (read-only, **tidak mengubah file apa pun**):

```bash
node scripts/promote-draft.ts --draft scripts/drafts/anilist-<slug>.json
```

Skrip akan memvalidasi otomatis:
- Seluruh 9 flag `masterAuditChecklist` bernilai `true` (dan tidak ada flag tambahan yang `false`).
- File tujuan benar-benar ada di `public/cards/`.
- Header biner file adalah JPEG valid (`FF D8 FF`).
- Ukuran file berada di rentang **50 KB–1,5 MB**.
- `proposedId` belum ada di `prisma/seed.ts` (dan tidak duplikat dalam batch yang sama).
- Nama file sudah tercatat di `assets-downloads/ASSETS.md`.

Jika satu saja validasi gagal, skrip keluar dengan kode status non-nol dan menampilkan daftar alasan kegagalan secara rinci.

---

### Tahap 5 — Terapkan ke `prisma/seed.ts` (`--apply`) & Jalankan Seed

Hanya setelah `--dry-run` lulus 100%, jalankan:

```bash
node scripts/promote-draft.ts --draft scripts/drafts/anilist-<slug>.json --apply
```

Perilaku `--apply`:
1. Menjalankan ulang seluruh validasi; bila ada kegagalan, proses dibatalkan tanpa mengubah file apa pun.
2. Membuat backup otomatis di `prisma/seed.ts.bak`.
3. Menyisipkan entri `SeedCard` baru secara aditif tepat sebelum penutup array `SEED_CARDS` di `prisma/seed.ts`.

Setelah `--apply` berhasil:

```bash
npx tsc --noEmit
npx prisma db seed
```

> **Catatan:** Pastikan sudah membuat backup database Neon sebelum menjalankan `npx prisma db seed` ke lingkungan produksi, dan tambahkan kartu ke banner terkait di `prisma/seed.ts` bila ingin memasukkannya sebagai *Rate Up* atau kartu eksklusif event.
