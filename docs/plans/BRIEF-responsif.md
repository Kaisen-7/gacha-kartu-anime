# Brief — Responsif Penuh Website Gacha (Mobile, Tablet, Desktop)

Perintah Master 2026-12-11 16:30 WIB: "Buat web/aplikasi ini responsif".
Status: brief untuk Planner (Ai Hayasaka) — susun PLAN-responsif.md; eksekusi oleh Executor HANYA setelah Master menyetujui rencana.

## 1. Latar Belakang

- Website Gacha Kartu Anime v5 live (commit f18dc41, 2026-12-11 ~14:17 WIB): pencarian kartu, unduh hasil pull, tautan publik pull, wiki karakter, animasi summon per rarity, importer AniList.
- UI polish 2026-12-11 11:42 WIB sudah memperbaiki: drawer hamburger mobile, grid beranda, pesan dbOffline ramah, navbar + logo "G" di /login, kontras tombol/leaderboard, rail snap-scroll tab banner mobile.
- Namun halaman dan komponen BARU v5 belum pernah lolos cek visual mobile/desktop sama sekali (verifikasi v5 hanya sampai level SSR/HTTP karena Playwright tidak bisa jalan di VM): `/cards/[id]` (CardDetailView), `/pull/[token]` (SharedPullView), input pencarian di InventoryGrid, tombol Unduh Gambar + Bagikan Tautan + panel tautan aktif di ringkasan SummonAnimation, serta efek aura/partikel per rarity di viewport kecil.
- Dugaan: Master menemukan tampilan yang belum rapi saat membuka dari HP setelah v5 live — audit ini harus menemukan dan memperbaiki semua titik itu, bukan hanya halaman v5.

## 2. Cakupan

Seluruh rute yang ada:
- `/`, `/gacha`, `/inventory` (Koleksiku + Katalog + pencarian), `/history`, `/leaderboard`, `/missions`, `/login`, `/privacy`, `/profile/[id]`, `/cards/[id]`, `/pull/[token]`.

Breakpoint yang wajib lolos:
- Mobile kecil 360 px dan 390 px (HP Master)
- Tablet 768 px
- Desktop 1280 px
- Lebar 1920 px

## 3. Kriteria Responsif (definisi "selesai")

- Nol overflow horizontal (scrollWidth <= innerWidth) di semua rute × semua breakpoint di atas.
- Teks tidak terpotong, tidak bertumpuk, dan tidak keluar dari kartu/modal.
- Target ketuk interaktif (tombol, tautan, ikon nav, tab) minimal ~44 px di mobile.
- Grid kartu menyesuaikan jumlah kolom per breakpoint (mis. 2 kolom mobile, bertambah di tablet/desktop) tanpa slot kosong yang janggal.
- Gambar kartu/banner proporsional di semua ukuran; tidak ada gambar yang terpotong aneh atau memaksa lebar halaman.
- Drawer mobile, modal preview, ringkasan summon, dan panel tautan aktif berfungsi penuh di 390 px (tombol terlihat, bisa diklik, tidak tertutup elemen lain).
- Efek aura/partikel summon tidak menimbulkan scrollbar liar atau layout shift di viewport kecil; tetap menghormati `prefers-reduced-motion`.
- Navbar tidak overflow saat login di mobile (6 tautan + logo + mute + badge + tombol keluar).

## 4. Batasan

- HANYA tampilan dan responsivitas — tanpa perubahan mekanik gacha (rate, pity, limit, duplikat, streak), tanpa fitur baru, tanpa perubahan skema database, tanpa library eksternal baru.
- Tanpa mengubah isi/konten halaman; hanya layout, spacing, ukuran, dan perilaku breakpoint.
- Aturan gambar Master tetap berlaku bila ada penggantian aset (tidak direncanakan; ganti hanya bila Planner menemukan aset yang memang merusak layout dan Master menyetujuinya).
- Push/deploy HANYA setelah Master menyetujui hasil verifikasi lokal.

## 5. Yang Diharapkan dari Planner

- Audit kode seluruh rute di atas dan daftarkan temuan spesifik per rute × breakpoint (apa yang rusak, di file/komponen mana, seberapa parah).
- Susun PLAN-responsif.md langkah atomik (maksimal 1–3 file per langkah) dengan kriteria validasi tiap langkah, termasuk verifikasi Playwright desktop 1280×800, tablet 768×1024, dan mobile 390×844 (dan 360 px bila memungkinkan).
- Bila ada pilihan desain yang butuh Master (mis. prioritas mobile-first vs desktop-first, atau penyederhanaan layout di mobile), ajukan sebagai keputusan dengan rekomendasi.
- Patuhi AGENTS.md proyek (Next.js 16, cacheComponents — dilarang menambah dynamic/runtime/revalidate) dan pola `*Override` + `<Suspense>` yang sudah ada.
