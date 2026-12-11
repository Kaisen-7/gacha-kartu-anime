# Brief — Perbaiki Tampilan Mobile & Desktop (UI Polish)

Perintah Master 2026-12-11 10:46 WIB: "Perbaiki tampilan mobile dan desktop".
Status: brief untuk Planner (Ai Hayasaka) — susun PLAN-UI.md; eksekusi oleh Executor (Eiai Nano) HANYA setelah Master menyetujui rencana.

## 1. Latar Belakang

Website Gacha Kartu Anime sudah live v4 (2026-12-11 10:29 WIB): 120 kartu, 25 seri, 7 banner, BGM, misi, leaderboard, profil showcase, rate limit. Audit visual dilakukan 2026-12-11 10:48 WIB lewat browser (tamu, tanpa login).

Batasan audit: viewport browser tidak bisa diatur — pengamatan langsung hanya di desktop 1920×959. Mobile 390×844 TIDAK terverifikasi lewat tangkapan layar; risiko mobile di bawah ini hanya inferensi dari struktur layout dan HARUS diverifikasi Executor lewat Playwright (desktop 1280×800 + mobile 390×844) sebelum/sesudah perbaikan.

## 2. Temuan Audit (desktop 1920, teramati)

### Beranda (/)
1. Tinggi gambar kartu banner tidak konsisten: baris pertama pendek/terpotong (~1/3 tinggi kartu), baris kedua jauh lebih tinggi — grid tidak rata.
2. Gambar Frieren di kartu "Frieren: Beyond Journey's End" berlatar putih polos dan tampak terpotong — terlihat seperti placeholder, berbeda gaya dari gambar lain.
3. Grid "Semua Banner" 7 kartu dalam 4 kolom — baris terakhir hanya 3 kartu, satu slot kosong di kanan bawah.
4. Jarak vertikal antar-seksi terasa longgar.
5. Footer tidak seimbang: teks kiri membungkus 2 baris sempit, tautan kanan sejajar 1 baris.

### Gacha (/gacha)
1. **BUG (intermiten, serius):** spanduk kuning berisi pesan teknis "Database belum tersambung atau belum di-seed. Menampilkan pratinjau banner — jalankan npx prisma db push dan npx prisma db seed..." tampil di produksi. Pemicu: prop `dbOffline` di `src/components/gacha/BannerView.tsx` (baris ~229). Cek ulang agen utama 10:50 WIB: spanduk TIDAK tampil (data asli termuat) — jadi ini intermiten, kemungkinan saat koneksi Neon sempat gagal. Perlu diperbaiki: jangan tampilkan pesan teknis ke pengguna; ganti dengan status ramah (mis. loading/percobaan ulang) dan/atau retry otomatis.
2. Gambar sempat telat/gagal dimuat saat pertama dibuka (kartu besar Frieren + thumbnail tampak gelap/kosong, 3 gambar pending) — ada kedipan/keterlambatan muat yang terlihat.
3. Kartu "Kuota Harian": teks "Reset 00:00 WIB · 13:10:24" membungkus ke baris kedua, angka timer kecil dan kontras rendah.
4. Tombol pull nonaktif ("Masuk untuk 1x Pull" / "Masuk untuk 10x Pull") abu-abu di atas gradien ungu/oranye, kontras teks rendah, subteks "10 Pull · Sisa 100" sangat kecil.
5. Kolom kiri (info rate-up + thumbnail) menyisakan ruang kosong besar di bawah thumbnail; kartu besar Frieren di kanan juga menyisakan ruang kosong — komposisi dua kolom tidak seimbang.
6. Gambar kecil Frieren di kotak "KARTU RATE UP BANNER (50/50)" berlatar putih dan terpotong.

### Peringkat (/leaderboard)
1. Paling rapi: podium, tab, tabel sejajar baik; tidak ada overflow/teks terpotong.
2. Ruang kosong besar di bawah tabel (konten berakhir ~2/3 tinggi layar, footer jauh di bawah).
3. Teks "Profil Privat" baris peringkat 2–5 abu-abu di atas latar gelap, kontras rendah, ukuran kecil.
4. Header tabel abu-abu kecil — paling redup dibanding isi tabel.

### Misi (/missions)
1. Sebagai tamu langsung dialihkan ke /login tanpa penjelasan — konten Misi tidak bisa diaudit sebagai tamu. Di halaman login hanya tertulis "Selamat Datang Kembali", tanpa konteks "Masuk untuk melihat Misi".

### Login (/login)
1. Tidak ada navbar seperti halaman lain — hanya tautan kecil "← Kembali ke Beranda", tanpa logo/navigasi; halaman terasa terputus.
2. Ruang kosong vertikal sangat besar di atas dan di bawah kartu login (kartu ~384 px di tengah layar 1920 px).
3. Tombol "Lanjutkan dengan Google" tidak menampilkan logo "G" Google, hanya ikon panah — menyesatkan/mirip tombol biasa.
4. Pemisah "atau lanjut dengan email", tautan "Lupa kata sandi?", ikon mata kolom kata sandi berukuran kecil dan kontras rendah.
5. Yang bagus: label, kolom isian, tombol "Masuk" memadai dan mudah dibaca; tidak ada overflow.

### Yang sudah bagus (umum)
Tema gelap konsisten; navbar desktop rapi dengan status aktif jelas; tipografi judul dan hierarki bagian jelas; tidak ada horizontal overflow, teks terpotong, atau elemen bertumpuk pada lebar 1920 px.

## 3. Risiko Mobile 390×844 (belum terverifikasi — wajib dicek Executor)
- Navbar 6 tautan tanpa hamburger yang terlihat.
- Grid 4 kolom banner beranda, 3 kartu fitur, 3 kartu langkah — kemungkinan menumpuk 1–2 kolom.
- 3 kartu statistik /gacha (Kuota Harian, Bonus Pull, Streak) sejajar — kemungkinan menyempit/menumpuk; tombol pull lebar penuh perlu dicek ukuran ketuknya; kartu besar Frieren dapat mendominasi layar.
- Tabel Peringkat 7 kolom hampir pasti tidak muat tanpa gulir horizontal atau penyederhanaan kolom; podium 3 kolom perlu dicek.
- Kartu login sempit kemungkinan sudah pas, tetapi tautan "Kembali ke Beranda" dan kontrol kecil (ikon mata, "Lupa kata sandi?") perlu dicek target ketuknya (min. 44 px).
- Halaman Misi dan Inventaris ber-sesi tidak bisa diaudit sebagai tamu — Executor memeriksa yang bisa dicapai tanpa login; bagian ber-sesi dicatat sebagai batasan.

## 4. Batasan
- Hanya perbaikan tampilan (layout, spacing, kontras, konsistensi gambar, status/empty state). TANPA perubahan mekanik gacha (rate, pity, limit, konversi, streak), TANPA fitur baru, TANPA trading.
- Perbaikan spanduk `dbOffline` termasuk dalam cakupan (ini bug tampilan + pesan pengguna).
- Gambar banner Frieren (banner-frieren.jpg) boleh diganti dengan versi yang lebih cocok bila ditemukan yang layak (aturan gambar Master tetap berlaku: analisis kelayakan dulu, kualitas mengikuti kelangkaan).
- Push/deploy HANYA setelah Master menyetujui hasil verifikasi lokal.

## 5. Yang Perlu Diputuskan Master (saat rencana disajikan)
1. Apakah spanduk `dbOffline` dihapus total (tampilkan loading/retry ramah) atau diganti pesannya saja.
2. Apakah gambar banner Frieren diganti atau dipertahankan.
3. Prioritas bila ada temuan mobile yang bertentangan dengan tampilan desktop.
