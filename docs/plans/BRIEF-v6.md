# BRIEF v6 — Paket Pengembangan Penuh (disetujui Master 2026-12-12 12:07 WIB)

Master menyetujui SEMUA saran pengembangan berikut. Tugas Planner: susun rencana presisi berfase agar tiap fase bisa dieksekusi, diverifikasi, dan di-deploy terpisah tanpa saling memblokir. Fase yang terikat waktu (event Natal) harus bisa rilis lebih dulu.

## Keadaan saat ini (v5 + polish, live)
- 120 kartu (UR 16/SSR 28/SR 39/R 37), 25 seri, 7 banner (5 permanen + 2 event).
- Banner event aktif: "Heroic Alchemy — Deku & Edward Elric" berakhir **2026-12-25**, "Kinetic Rush — Shoyo Hinata & Mob" berakhir **2027-01-10**. 4 UR eksklusif hanya di banner event-nya.
- Mekanik: 100 pull/hari reset 00:00 WIB, bonusPulls/dupePoints persisten, konversi duplikat R+20/SR+100/SSR+500/UR+1500 poin (100 poin = 1 bonus pull), rate UR 0,3%/SSR 1,5%/SR 8,2%/R 90%, soft pity 120, hard pity 150, 50/50 Rate Up, garansi ≥1 SR per 10-pull, streak harian +2 s.d. +10 bonus pull.
- Fitur: misi harian, 9 achievement, leaderboard, profil publik opt-in + showcase pin 6 kartu, pencarian kartu, wiki /cards/[id], unduh gambar hasil pull, tautan bagikan hasil pull (bisa dicabut), BGM + SFX reverb, border berlapis + animasi cutscene kartu langka, responsif penuh.
- Stack: Next.js 16.5.0, React 19, TypeScript, Tailwind v4, Prisma 6.19.3, Better Auth, Motion, Lucide. DB Neon PostgreSQL produksi. Baca `node_modules/next/dist/docs/` sebelum menulis kode (aturan AGENTS.md proyek).
- Importer AniList `scripts/import-anilist.ts` ada, tetapi graphql.anilist.co 403 dari VM — draf 3 seri (Kaguya-sama, Vinland Saga, Steins;Gate) menunggu dijalankan Master dari koneksi lokal. Rencana v6 TIDAK boleh bergantung pada draf itu.

## Sembilan item yang disetujui Master
1. **Rotasi banner event + event Natal/Tahun Baru.** Banner event baru edisi Natal (kartu edisi terbatas) rilis sebelum 20 Des 2026, plus mekanisme rotasi: banner event berakhir otomatis sesuai jadwal dan digantikan banner event berikutnya tanpa intervensi manual. Banner permanen tidak berubah.
2. **Pipeline kartu baru** — siapkan jalur promosi draf AniList menjadi kartu seed (review manual + audit gambar tetap wajib) agar seri baru mudah ditambahkan di masa depan. Eksekusi import tetap di koneksi lokal Master.
3. **Hadiah penyelesaian set seri** — melengkapi semua kartu satu seri memberi hadiah satu kali (bonus pull) + lencana/tanda di profil dan inventaris.
4. **Kalender hadiah login 7 hari** — kalender visual, klaim harian, hadiah terbesar di hari ke-7, siklus berulang.
5. **Wishlist / spark** — pemain memilih kartu target dan dijamin mendapatkannya setelah jumlah pull tertentu. Menyentuh mekanik pity: desain angka harus menjaga ekonomi pull tetap sehat (100/hari + konversi duplikat + misi sudah royal).
6. **Kartu UR beranimasi** — lapisan gerak/parallax mengikuti tilt agar UR terasa beda kelas. Batasan: gambar kartu adalah gambar datar tunggal (tidak ada layer karakter terpisah) — desain harus bekerja dengan gambar datar + foil/glow/partikel/frame.
7. **PWA** — manifest + ikon + service worker seperlunya agar situs bisa di-install ke layar utama HP. Ikon diturunkan dari logo yang ada.
8. **Meter keberuntungan / statistik personal** — rate UR/SSR aktual vs rate resmi, total pull, seri terbanyak, dsb. dari data PullHistory yang sudah ada.
9. **Follow teman** — mengikuti profil pemain lain dan melihat koleksi/showcase-nya. Wajib menghormati privasi yang ada: profil hanya bisa diikuti/dilihat bila `isProfilePublic` aktif; email tidak pernah ditampilkan.

## Batasan keras
- TANPA trading (ditolak Master, risiko penipuan) dan TANPA card battle (dikecualikan Master) — dalam bentuk apa pun.
- TANPA shop/top-up/uang asli. Semua hadiah dalam bonus pull/poin yang sudah ada.
- Gambar kartu baru (event Natal): diunduh dari internet, BUKAN dibuat AI; WAJIB audit kelayakan sebelum dipakai — kualitas mengikuti kelangkaan (UR/SSR art terbaik), karakter di bawah umur (SMP ke bawah) tidak boleh pakaian terbuka/renang/dalam/pose suggestif tanpa pengecualian; perempuan dewasa terbuka boleh; laki-laki baju default terbuka boleh bila epik. Sumber dicatat di `assets-downloads/ASSETS.md`.
- Perubahan skema DB: aditif, backup Neon sebelum `db push`, seed aditif (tidak menghapus data pemain).
- Klaim hadiah (set, kalender) anti double-claim: transaksi + constraint unik, pola sama seperti misi/achievement v4.
- Performa grid katalog 120 kartu tidak boleh jank; `prefers-reduced-motion` dihormati; responsif 360/390/768/1280/1920 nol overflow.
- Library baru hanya bila benar-benar perlu dan disebutkan eksplisit di rencana untuk persetujuan Master.

## Keputusan yang perlu rekomendasi Planner (Opsi A/B, Master memilih)
1. Urutan fase eksekusi (event Natal duluan vs urutan lain) dan isi tiap fase.
2. Event Natal: jumlah kartu baru, seri/karakter yang dipilih, tanggal mulai–berakhir banner, nasib 2 banner event lama setelah berakhir (kartu eksklusifnya masuk banner permanen, masuk arsip, atau hilang sampai event berikutnya).
3. Spark: ambang pull, cakupan (per banner/per akun), interaksi dengan pity 120/150 dan 50/50, apakah target bisa diganti.
4. Hadiah set seri: besaran bonus pull per seri (seragam atau mengikuti ukuran/kelangkaan seri).
5. Kalender login: besaran hadiah hari 1–7, aturan siklus (berurutan vs akumulatif, apa yang terjadi bila bolong).
6. Follow: siapa yang bisa diikuti, apakah jumlah follower ditampilkan, apakah ada feed aktivitas.
7. UR beranimasi: pendekatan visual dengan gambar datar.

## Verifikasi yang diharapkan per fase
- tsc/lint/build lolos; smoke test rute 200; screenshot desktop + mobile fitur baru; nol overflow; console bersih.
- Fitur ber-sesi diuji dengan akun uji sementara (cookie bertanda tangan) lalu data uji dibersihkan dan hitungan DB diverifikasi.
- Gambar baru diaudit visual satu per satu sebelum seed.
- Push/deploy per fase hanya setelah Master menyetujui hasil verifikasi lokal fase itu.
