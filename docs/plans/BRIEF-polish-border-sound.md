# BRIEF — Polish Border Kartu & Efek Suara "Lebih Megah"

Permintaan Master 2026-12-12 10:43 WIB: *"Tolong perbagus border kartunya dan efek suaranya agar lebih bagus lagi dan megah."*

## Konteks
- Website Gacha Kartu Anime live di https://gacha-kartu-anime.vercel.app (Next.js 16, React 19, Tailwind v4, Motion, Lucide). 120 kartu, 7 banner. Mekanik TIDAK diubah.
- Kartu dirender komponen `src/components/gacha/HoloCard.tsx` (602 baris): varian grid/reveal/preview, tilt 3D, tap-to-flip, foil + glare untuk SSR/UR.
- Suara disintesis Web Audio API di `src/lib/sound.ts` (486 baris): `SoundManager` singleton, SFX (click/flip/pull/reveal per rarity/error) + BGM sintesis di `/` dan `/gacha`. Tombol mute di Navbar, `localStorage` kunci `gacha-sound-muted`, default aktif.

## Keadaan border saat ini (`RARITY_STYLES` di HoloCard.tsx)
- R: border 2px sky polos, hairline inner rim, tanpa ornamen, tanpa foil.
- SR: border 2px ungu polos, hairline inner rim, tanpa ornamen, tanpa foil.
- SSR: rim gradasi emas animasi 2px (`holo-gold-border`), hairline amber, ornamen sudut kecil (2.5×2.5), foil color-dodge + sheen sweep (non-grid), glare interaktif.
- UR: rim gradasi prismatik animasi 2px (`holo-prismatic-border`), hairline putih, ornamen sudut kecil sama, foil + sheen + glare.
- Badge rarity + bintang, pill seri, scrim bawah untuk teks.

## Keadaan suara saat ini (`src/lib/sound.ts`)
- `scheduleTone`: satu osilator → gain → `ctx.destination`. Tanpa master chain, tanpa reverb/delay, tanpa noise.
- click: blip sine 800→640 Hz. flip: sweep sawtooth 300→600 Hz lowpass. pull: 2 nada naik (sine + triangle detune). reveal: R 1 nada, SR 2 nada, SSR 4 nada × 2 lapis, UR boom 60 Hz + 5 nada × 2 lapis. error: triangle menurun.
- BGM: pola arpeggio sintesis, berhenti di rute lain/tab tidak aktif.

## Tujuan
1. **Border kartu lebih bagus dan megah** — bingkai terasa premium dan berjenjang jelas per rarity: R tetap sederhana tapi rapi, SR naik kelas, SSR mewah emas, UR paling megah prismatik. Ornamen, rim ganda, kilau foil, glow, dan detail kecil yang membuat kartu terasa seperti koleksi berharga — bukan sekadar garis 2px.
2. **Efek suara lebih bagus dan megah** — SFX terasa seperti game gacha premium: fanfare reveal berlapis dengan ruang (reverb hall), whoosh dan sparkle, impact untuk UR, pull yang membangun ketegangan. Tetap sintesis Web Audio murni.

## Batasan keras
- TANPA library baru, TANPA file audio/gambar baru: border murni CSS/Tailwind (+ keyframes di `globals.css` bila perlu), suara murni Web Audio API.
- TANPA perubahan mekanik, skema DB, rate, atau alur pull. TANPA trading, TANPA card battle.
- Performa grid: inventaris/katalog me-render puluhan kartu sekaligus — animasi border harus murah (transform/opacity/background-position), tidak boleh jank di HP. Hormati `prefers-reduced-motion`.
- Responsif penuh dipertahankan (360/390/768/1280/1920, nol overflow). Target ketuk ≥44 px tidak berubah.
- Suara: hanya dari aksi pengguna (autoplay policy), mute tetap mengendalikan SFX+BGM, SSR-safe, tidak ada bunyi saat tab tidak aktif untuk BGM (perilaku lama dipertahankan). Volume tidak boleh clipping/menyakitkan telinga.
- Next.js 16: baca `node_modules/next/dist/docs/` sebelum menulis kode (aturan `AGENTS.md` proyek).

## Keputusan yang perlu rekomendasi Planner (Opsi A/B, Master memilih)
1. Sejauh mana border R/SR dinaikkan — tetap beda jauh dari SSR/UR agar hierarki rarity terasa, atau semua naik kelas bersama?
2. Foil/sheen untuk SR juga, atau tetap eksklusif SSR/UR?
3. Reverb suara: feedback delay sederhana ("hall") vs convolver dengan impulse buatan — mana yang lebih megah tapi tetap ringan?
4. BGM disentuh sekalian agar lebih megah, atau fokus SFX saja dulu?

## Verifikasi yang diharapkan
- tsc/lint/build lolos; smoke test rute 200.
- Screenshot desktop + mobile: grid kartu 4 rarity, reveal SSR/UR, preview — border terlihat megah dan tidak overflow.
- Suara tidak bisa didengar agen: verifikasi kode (rantai audio, gain aman, tidak ada node bocor) + Master dengar sendiri di perangkatnya.
- Push/deploy hanya setelah Master menyetujui hasil verifikasi lokal.
