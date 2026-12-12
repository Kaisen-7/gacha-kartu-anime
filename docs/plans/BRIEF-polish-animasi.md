# BRIEF TAMBAHAN — Animasi Kartu & Animasi Mendapatkan Kartu Langka "Lebih Megah"

Permintaan tambahan Master 2026-12-12 10:53 WIB: *"Oh iya aku ingin menambahkan animasi kartu nya juga agar lebih bagus dan megah dan juga animasi mendapatkan kartu langka."*

Dokumen ini adalah addendum untuk `BRIEF-polish-border-sound.md` + `PLAN-polish-border-sound.md` (border + suara, sudah direncanakan, menunggu persetujuan Master). Paket polish yang sama, dieksekusi dan diverifikasi sekali jalan: border + suara + animasi.

## Keadaan animasi saat ini

### `src/components/gacha/SummonAnimation.tsx` (935 baris)
- Fase **aura**: orb gradasi per rarity tertinggi (durasi R 1050 ms → UR 1650 ms), label teks. SSR: cincin emas ganda + light sweep + 7 partikel bintang. UR: 2 cincin orbital berlawanan arah + prismatic sweep + 12 partikel burst.
- Fase **reveal**: kartu satu per satu (rarity terendah → tertinggi), flip-in `rotateY 180→0` dengan scale overshoot (UR 0,72→1,06→1; SSR/SR 0,8→1,03→1), glow blur di belakang. SR: 1 cincin mengembang. SSR: 2 cincin + 7 partikel. UR: 2 cincin putar dashed + 12 partikel + pill "ULTRA RARE SUMMON!!".
- Fase **summary**: grid hasil pull. Tombol Lewati selalu tampil; `prefers-reduced-motion` dihormati (durasi dipangkas).

### `src/components/gacha/HoloCard.tsx`
- Tilt pegas (stiffness 260, damping 24) mengikuti pointer, glare mengikuti posisi pointer, tap-to-flip pegas, foil color-dodge + sheen sweep (non-grid), `hover-zoom-img` di grid.

## Tujuan
1. **Animasi kartu lebih bagus dan megah** — tilt/flip terasa premium dan hidup, foil bereaksi terhadap gerakan, kartu SSR/UR terasa "bernyawa" saat dilihat dari dekat (preview/reveal), grid tetap ringan.
2. **Animasi mendapatkan kartu langka lebih megah** — momen SSR dan terutama UR terasa seperti cutscene game gacha AAA: pembangunan ketegangan di fase aura, ledakan cahaya saat kartu terbuka, sinar/partikel/hujan sparkle, teks rarity yang menghentak masuk, dan ringkasan hasil yang merayakan kartu terbaik. R/SR tetap cepat dan tidak berlebihan agar pull 10× tidak terasa lambat.

## Batasan keras (sama dengan brief utama)
- TANPA library baru: hanya Motion (sudah terpasang) + CSS keyframes. TANPA file gambar/audio baru. Partikel = DOM/Motion atau Canvas 2D murni bila Planner menilai perlu.
- TANPA perubahan mekanik, skema DB, rate, alur pull, atau urutan reveal. Tombol Lewati tetap selalu tampil dan berfungsi; hasil pull tidak berubah oleh animasi.
- Performa: animasi berat hanya di fase aura/reveal (1 kartu aktif) dan preview; grid katalog 120 kartu tidak boleh jank. Hormati `prefers-reduced-motion` (semua animasi baru harus punya jalur reduced-motion yang tetap rapi).
- Durasi total tidak boleh membuat pull terasa lambat: aura + reveal per kartu tetap dalam orde detik; 10-pull tetap nyaman dilewati.
- Responsif 360/390/768/1280/1920 nol overflow; efek layar penuh tidak boleh memicu scroll horizontal. Target ketuk ≥44 px.
- Sinkron dengan suara baru dari `PLAN-polish-border-sound.md`: momen visual (flash, flip, fanfare) harus selaras dengan `playPull`/`playReveal` per rarity.
- Next.js 16: baca `node_modules/next/dist/docs/` sebelum menulis kode.

## Keputusan yang perlu rekomendasi Planner (Opsi A/B, Master memilih)
1. Seberapa dramatis momen UR — flash layar + sinar berputar + guncangan halus (screen shake) + hujan sparkle, atau tetap elegan tanpa shake/flash keras?
2. Partikel: DOM/Motion (konsisten dengan kode sekarang) vs Canvas 2D (lebih banyak partikel, kode baru) — mana yang sepadan?
3. Durasi aura SSR/UR diperpanjang sedikit demi ketegangan, atau pertahankan durasi sekarang?
4. Kartu SSR/UR di preview diberi animasi idle (melayang/glow bernapas), atau tetap diam sampai disentuh?

## Verifikasi yang diharapkan
- tsc/lint/build lolos; smoke test rute 200.
- Screenshot/video frame desktop + mobile: fase aura SSR/UR, momen reveal SSR/UR, summary 10-pull, preview kartu UR — terlihat megah, nol overflow.
- Uji tombol Lewati di tengah animasi; uji `prefers-reduced-motion`.
- Push/deploy hanya setelah Master menyetujui hasil verifikasi lokal.
