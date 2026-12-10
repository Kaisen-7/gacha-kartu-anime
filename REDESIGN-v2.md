# Brief Redesign v2 — Sistem Gacha (permintaan Master 2026-12-10 18:30 WIB)

Permintaan Master, kata-kata asli (jangan diubah maknanya):
> "Seperti ya aku ingin ubah deh sistem gacha ini tidak memakai koin tapi memakai limit harian yaitu 100/hari, dan juga aku ingin jadi sistem koleksi kartu yang mempunyai kartu duplikat konvert menjadi limit yang bisa digacha kembali, untuk sistem pity bisa ditambahkan lagi agar lebih susah, tambahkan lagi character kartu anime lainnya sebanyak-banyaknya dan juga download asset gambar ya yang bagus HD yang ada di internet misalnya di pinterest, pixiv, dan lain-lain, berlaku juga ke gambar lama yang tidak jernih ganti"

## 5 perubahan yang diminta

1. **Hapus koin, ganti limit harian 100 pull/hari.** Tidak ada lagi mata uang koin.
   Sistem limit harian yang baru harus didefinisikan lengkap: apa yang dihitung,
   kapan reset (zona waktu), apakah sisa limit hangus atau menumpuk, dan apa
   yang terjadi pada data koin lama (kolom `coins`, klaim harian +160).
2. **Sistem koleksi + duplikat dikonversi jadi limit.** Kartu duplikat yang
   didapat saat gacha diubah menjadi limit (pull tambahan) yang bisa dipakai
   gacha lagi. Definisikan: apakah kartu duplikat tetap menambah hitungan
   koleksi atau dikonsumsi, dan berapa nilai konversi per rarity (R/SR/SSR/UR).
3. **Pity dibuat lebih susah.** Sistem pity saat ini: UR 0,6%, soft pity pull
   ke-74, hard pity pull ke-90; SSR 2,4%; SR 12,0% + garansi minimal 1 SR
   tiap 10-pull; R 85,0%. Usulkan angka baru yang konkret (rate dan/atau
   ambang pity) beserta alasannya.
4. **Tambah karakter kartu anime sebanyak-banyaknya.** Roster saat ini 12 kartu
   (UR: Frieren, Gojo; SSR: Jinwoo, Fern, Makima; SR: Stark, Megumi, Hae-In,
   Power; R: Yuji, Denji, Jinho) dalam 1 banner aktif "Beyond Journey's End —
   Frieren Rate Up". Usulkan target jumlah total yang masuk akal untuk satu
   fase eksekusi, daftar karakter + rarity + series, dan bagaimana banner
   menangani roster yang membesar (tetap 1 banner atau lebih).
5. **Gambar kartu HD dari internet + ganti gambar lama yang tidak jernih.**
   Unduh gambar HD (bukan generate). Sumber yang disebutkan Master: Pinterest,
   Pixiv, dan lain-lain. Gambar lama (13 JPG di `public/cards/`, 24–111 KB,
   dari CDN MyAnimeList — lihat `assets-downloads/ASSETS.md`) diganti dengan
   versi yang lebih jernih/HD. Perhitungkan: Pixiv (`i.pximg.net`) umumnya
   butuh header Referer dan sering memblokir unduhan langsung; Pinterest
   (`i.pinimg.com`) biasanya bisa diunduh langsung; CDN MyAnimeList sudah
   terbukti bisa. Rencana harus memuat strategi sumber + fallback per kartu,
   kriteria verifikasi gambar (format valid, resolusi minimum, ukuran file),
   dan pencatatan sumber + pemegang hak cipta di `assets-downloads/ASSETS.md`
   seperti sebelumnya. Proyek ini fan project Master; jangan klaim kepemilikan
   artwork.

## Keadaan saat ini (baca file aslinya sebelum merencana)

- Proyek: `workspace/gacha-kartu-anime/` (Next.js 16.5.0, React 19.3.1,
  TypeScript, Tailwind v4, Prisma 6.19.3, Better Auth 1.7.30, Motion).
- Skema DB: `prisma/schema.prisma` — tabel `User` (termasuk `coins`),
  `Card`, `Banner`, `BannerCard`, `UserCard` (hitungan duplikat `count`),
  `PityTracker`, `PullHistory`, plus tabel Better Auth.
- Logika gacha: `src/lib/gacha-rates.ts` (rate + pity), `src/actions/gacha.ts`
  (`pullGacha`, RNG `crypto.randomInt`, satu transaksi Prisma),
  `src/actions/reward.ts` (`claimDaily` +160 koin/24 jam — akan dihapus).
- UI: `src/components/gacha/BannerView.tsx`, `SummonAnimation.tsx`,
  `InventoryGrid.tsx` (filter rarity/series, badge `xN`), `HoloCard.tsx`,
  `src/components/ui/Navbar.tsx` (menampilkan koin).
- Rute: `/`, `/gacha`, `/inventory`, `/login`. Login Google sudah aktif
  (OAuth saja, tanpa Discord).
- DB produksi Neon sudah terisi: 1 banner + 12 kartu (seed idempotent
  `prisma/seed.ts`). Situs live di https://gacha-kartu-anime.vercel.app.
  Rencana harus memuat migrasi data: apa yang terjadi pada `coins`,
  `UserCard.count`, `PityTracker`, dan `PullHistory` yang sudah ada,
  serta apakah seed perlu diperbarui dan bagaimana seed baru diterapkan
  ke database produksi (tanpa menghapus koleksi user yang sudah ada,
  bila ada).
- Rencana lama: `PLAN.md` (v1). Jangan menimpa file itu; hasil kerja
  ini adalah `PLAN-v2.md`.

## Tugas Planner

Tulis `PLAN-v2.md` di workdir ini sesuai format wajib Planner: Ringkasan
Arsitektur, Daftar File Terdampak (Buat Baru/Modifikasi), Langkah Eksekusi
Berurutan (nama -> file -> spesifikasi input/output fungsi -> kriteria
validasi), Risiko & Edge Cases. JANGAN menulis blok kode implementasi
lengkap dan JANGAN memodifikasi file lain. Semua angka (limit harian,
nilai konversi duplikat, rate dan ambang pity baru, jumlah kartu baru)
harus konkret dan beralasan — Master akan menyetujui atau merevisi
rencana ini sebelum eksekusi.

6. **Perbagus desain kartu.** (Tambahan Master 2026-12-10 18:31 WIB.)
   Tampilan kartu itu sendiri harus dipercantik: desain `HoloCard`
   (tilt + kilau holografik SSR/UR), kartu di animasi summon, dan kartu
   di grid inventory — dari segi visual, layout, tipografi, dan efek.
   Rencana harus memuat langkah desain ulang kartu yang konkret
   (komponen apa yang berubah, efek apa yang ditambah/diperbaiki),
   tetap dalam batasan: tanpa library eksternal baru kecuali rencana
   menyebutkannya eksplisit, dan tetap ringan di mobile.

7. **Preview kartu diperbagus khusus mobile layar sentuh.** (Tambahan Master
   2026-12-10 18:34 WIB.) Preview kartu harus terasa bagus di HP:
   efek tilt/kilau yang saat ini mengandalkan mouse hover harus bekerja
   dengan sentuhan (touch drag untuk tilt, ketuk untuk flip/balik kartu),
   ukuran kartu dan teks tetap terbaca di layar kecil, tidak ada
   interaksi yang hanya bisa dilakukan dengan mouse, dan animasinya
   tetap ringan di perangkat mobile. Rencana harus memuat langkah
   konkret untuk interaksi sentuh ini dan kriteria ujinya di viewport
   mobile (mis. 390px).
