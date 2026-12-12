# PLAN — Polish Border Kartu & Efek Suara "Lebih Megah"

## Ringkasan Analisis Kode Saat Ini

- **Komponen kartu:** `src/components/gacha/HoloCard.tsx` (602 baris) dipakai di 6 konteks:
  - `variant="grid"` (`interactive={false}`): `src/components/gacha/InventoryGrid.tsx` (hingga 120 kartu sekaligus di tab Katalog), `src/components/gacha/SummonAnimation.tsx` (summary hingga 10 kartu), `src/components/gacha/CardDetailView.tsx` (kartu terkait), dan `src/components/gacha/PublicProfileView.tsx` (showcase 6 kartu).
  - `variant="reveal"` (`interactive={true}`, `flippable={true}`): `src/components/gacha/SummonAnimation.tsx` (reveal 1 per 1) dan `src/components/gacha/BannerView.tsx` (featured card).
  - `variant="preview"` (`interactive={true}`, `flippable={true}`): `src/components/gacha/CardPreviewModal.tsx` dan `src/components/gacha/CardDetailView.tsx`.
- **Kelemahan border saat ini:**
  - `R` dan `SR` hanya garis polos `border-2` + hairline tipis; tidak terasa seperti bingkai koleksi.
  - `SSR` dan `UR` memakai ketebalan rim 2px yang sama, ornamen sudut yang **identik** (4 siku `h-2.5 w-2.5 border-amber-200/75` — bahkan UR masih memakai warna amber milik SSR), dan sisi belakang (`flippable`) hanya diberi garis border polos tanpa detail bingkai.
  - Animasi `holo-prismatic-border` dan `holo-gold-border` di `src/app/globals.css` aktif bahkan pada `variant="grid"` (potensi jank saat 120 kartu dirender di Katalog).
- **Kelemahan suara saat ini di `src/lib/sound.ts` (486 baris):**
  - Setiap `scheduleTone()` langsung menyambung `osc -> (optional lowpass) -> gain -> ctx.destination`. Tidak ada master bus, tidak ada `DynamicsCompressorNode` (risiko clipping saat nada UR bertumpuk), tidak ada reverb/ruang, tidak ada sumber noise (whoosh/sparkle/impact), dan tidak ada stereo spread.
  - Semua caller (`src/components/ui/Navbar.tsx`, `src/components/ui/BgmController.tsx`, `src/components/gacha/BannerView.tsx`, `src/components/gacha/SummonAnimation.tsx`, `src/components/gacha/HoloCard.tsx`, `src/components/gacha/CardPreviewModal.tsx`, `src/components/gacha/CardDetailView.tsx`, `src/components/gacha/InventoryGrid.tsx`) bergantung pada API publik `soundManager` yang sudah ada — kontrak metode publik **dipertahankan 100% kompatibel**.

---

## 1. Empat Keputusan untuk Dipilih Master (Opsi A vs Opsi B)

### Keputusan 1 — Sejauh mana border `R` dan `SR` dinaikkan?
- **Opsi A (Hierarki Ketat — Rekomendasi):**
  - `R`: bingkai metalik baja-biru rapi (rim gradasi tipis statis + hairline bevel dalam + tanpa ornamen sudut), tetap bersih dan sederhana.
  - `SR`: naik kelas jelas — rim gradasi ametis/violet metalik dengan aksen sudut minimalis (titik/siku kecil halus), rim ganda tipis, dan glow ungu lembut.
  - `SSR`: bingkai emas berlapis 3px dengan sheen bergerak, rim ganda emas-sampanye, ornamen sudut ganda (filigree siku + berlian sudut), dan aksen garis mahkota tipis di atas/bawah.
  - `UR`: bingkai prismatik berlapis 3px dengan rotasi/geser spektrum halus, rim ganda putih-prismatik, ornamen sudut berlian prismatik + crest bintang di puncak tengah, foil spektral lebih kaya, dan aura glow berlapis.
- **Opsi B (Semua Naik Kelas Bersama):**
  - `R` juga diberi ornamen sudut dan rim ganda, `SR` hampir setebal `SSR`.
- **Rekomendasi: Opsi A.**
  - **Alasan:** Inti psikologi gacha adalah kontras visual yang langsung terbaca dalam 0,2 detik. Jika `R` terlalu ramai, `SSR`/`UR` kehilangan rasa "megah" dan grid 120 kartu di Katalog terlihat penuh/berisik. Opsi A membuat `R` terasa rapi-premium, `SR` terasa naik kasta, dan `SSR`/`UR` benar-benar mencolok.

### Keputusan 2 — Foil/sheen untuk `SR` juga, atau tetap eksklusif `SSR`/`UR`?
- **Opsi A (Foil/Sheen Halus Khusus `reveal`/`preview` untuk `SR`, Grid Tetap Polos — Rekomendasi):**
  - Di `variant="grid"`, `SR` tidak memakai layer `mix-blend-color-dodge` maupun animasi sheen (nol beban ekstra di grid).
  - Di `variant="reveal"` dan `variant="preview"`, `SR` mendapat kilau satin ametis tipis (opacity rendah, tanpa efek pelangi) + glare interaktif lembut saat di-tilt. Foil holografik penuh + sheen sweep tetap eksklusif `SSR`/`UR`.
- **Opsi B (Eksklusif `SSR`/`UR` Sepenuhnya):**
  - `SR` sama sekali tidak memiliki kilau interaktif di `reveal`/`preview`.
- **Rekomendasi: Opsi A.**
  - **Alasan:** Saat Master menarik 10x pull (garansi minimal `SR+`) atau membuka preview kartu `SR`, kilau satin halus membuat kartu `SR` terasa "hidup" tanpa menyaingi ledakan foil emas `SSR` dan prismatik `UR`, serta 0% biaya performa di grid.

### Keputusan 3 — Reverb suara: Feedback Delay ("hall") vs Convolver dengan Impulse Buatan?
- **Opsi A (ConvolverNode dengan Synthetic Stereo Impulse Response + Send Bus — Rekomendasi):**
  - Membangkitkan 1 `AudioBuffer` stereo berdurasi ~1,6–1,8 detik sekali saja saat `AudioContext` pertama kali aktif (algoritma noise meluruh eksponensial dengan pre-delay ~18 ms + lowpass damping agar hangat seperti ruang konser/katedral).
  - Satu `ConvolverNode` global dipakai bersama via send bus (`sfxReverbSend -> ConvolverNode -> reverbReturnGain -> masterBus`). Setiap SFX mengatur kadar wet-nya sendiri (mis. `click` 0%, `flip` 12%, `pull` 28%, `reveal R/SR` 18–25%, `reveal SSR` 38%, `reveal UR` 50%).
- **Opsi B (Feedback Delay Sederhana):**
  - 1–2 `DelayNode` dengan loop feedback + lowpass filter.
- **Rekomendasi: Opsi A.**
  - **Alasan:** Untuk efek suara "megah" ala game gacha AAA, feedback delay tunggal terdengar seperti gema koridor/metallic ping, sedangkan `ConvolverNode` dengan impulse buatan 1,6 detik menghasilkan ruang hall simfonik yang dalam dan mulus. Beban CPU-nya ringan karena browser menjalankan FFT convolution native di audio thread dan hanya ada **1 instance ConvolverNode** untuk seluruh aplikasi (bukan per suara).

### Keputusan 4 — BGM disentuh sekalian, atau fokus SFX saja dulu?
- **Opsi A (Fokus SFX Penuh + Polish Ringan Master Chain BGM — Rekomendasi):**
  - Fokus utama pada desain ulang seluruh SFX (`click`, `flip`, `pull`, `reveal R/SR/SSR/UR`, `error`) agar benar-benar megah.
  - BGM **tidak** diubah melodi/strukturnya, tetapi dialirkan masuk ke `masterCompressor` dan diberi sedikit send ke reverb hall (kadar sangat rendah, ~12–15%) + sub-bass lembut agar menyatu dengan ruang suara SFX, sekaligus tetap menghormati volume rendah (`0.035`), mute, rute `/` & `/gacha`, serta tab hidden.
- **Opsi B (Fokus SFX Murni, BGM Tidak Disentuh Sama Sekali):**
  - Jalur BGM tetap langsung ke `ctx.destination` persis seperti sekarang.
- **Rekomendasi: Opsi A** (atau **Opsi B** jika Master ingin meminimalkan risiko perubahan suasana BGM yang sudah disukai).
  - **Alasan:** Menyalurkan BGM melalui `masterCompressor` mencegah clipping saat fanfare `UR` berbunyi di atas BGM yang sedang aktif, dan sentuhan reverb tipis membuat BGM terasa lebih hangat tanpa mengubah karakter lagunya.

---

## 2. Langkah Implementasi Atomik Berurutan

> **Pra-Langkah (Wajib sesuai `AGENTS.md` proyek):** Sebelum menyentuh kode apa pun, baca panduan relevan di `node_modules/next/dist/docs/` terkait Next.js 16 + Tailwind v4 CSS/Client Components agar tidak melanggar konvensi versi terpasang.

### Langkah 1 — Infrastruktur CSS Keyframes, Bingkai Berlapis & Reduced-Motion
- **File disentuh (1 file):**
  - `src/app/globals.css`
- **Perubahan konkret:**
  - Tambah/perbarui kelas dan `@keyframes` murni CSS (hanya menganimasikan `transform`, `opacity`, atau `background-position`):
    - `.holo-card-grid` — tambahkan `contain: layout style paint;` agar repaint kartu tidak merembet ke seluruh grid.
    - `.holo-frame-sr` — gradasi metalik ametis statis (`linear-gradient(135deg, ...)`).
    - `.holo-gold-border` (upgrade) — gradasi emas multi-stop (champagne → gold → deep amber → bright gold) dengan `background-size: 260% 260%`, animasi `holo-gold-shift` **hanya aktif** saat digabung modifier `.holo-animate` (non-grid), sedangkan di grid tampil statis tajam.
    - `.holo-prismatic-border` (upgrade) — gradasi spektrum prismatik halus (rose → gold → aqua → violet → rose) dengan `background-size: 300% 300%`, animasi `holo-prismatic-shift` **hanya aktif** dengan `.holo-animate` (non-grid).
    - `@keyframes holo-sheen-sweep` (upgrade) + `.holo-sheen-sweep` & `.holo-sheen-sweep-ur` — dua lapis kilau diagonal tipis berbasis `transform: translateX(...) skewX(-20deg)` dan `opacity`.
    - `@keyframes holo-aura-pulse` + `.holo-aura-pulse` — denyut cahaya halus berbasis `opacity` (`0.55` ↔ `0.95`) khusus `SSR`/`UR` non-grid (`reveal`/`preview`).
    - `.holo-foil-pattern` — tekstur mikro-foil diagonal sangat halus via `repeating-linear-gradient` CSS murni (tanpa gambar/SVG eksternal) untuk efek kartu koleksi fisik saat `reveal`/`preview`.
  - Perbarui blok `@media (prefers-reduced-motion: reduce)` agar menonaktifkan seluruh kelas animasi baru (`.holo-animate`, `.holo-sheen-sweep`, `.holo-sheen-sweep-ur`, `.holo-aura-pulse`).

### Langkah 2 — Upgrade Bingkai Berlapis, Ornamen Sudut & Sisi Belakang di `HoloCard`
- **File disentuh (1 file):**
  - `src/components/gacha/HoloCard.tsx`
- **Perubahan konkret:**
  - Perluas peta `RARITY_STYLES` dengan properti terstruktur per rarity:
    - `frameThickness`: `p-[2px]` untuk `R`/`SR`, `p-[3px]` untuk `SSR`/`UR` (menggantikan kombinasi `border-2` + `m-[2px]` agar sudut `rounded-2xl` / `rounded-[13px]` presisi tanpa celah piksel).
    - `frameBg`: gradasi metalik per rarity (`R` steel-sky, `SR` amethyst-violet, `SSR` gold metallic, `UR` prismatic iridescent).
    - `innerRim` & `innerSecondaryRim`: rim hairline tunggal untuk `R`, rim ganda berlapis untuk `SR`/`SSR`/`UR` (`inset-1.5` + `inset-[9px]` untuk `SSR`/`UR` dengan kontras elegan).
    - `cornerColor` & `cornerAccent`:
      - `R`: tanpa ornamen sudut.
      - `SR`: 4 siku sudut minimalis halus warna fuchsia/lavender (`h-2.5 w-2.5`).
      - `SSR`: 4 ornamen sudut emas ganda (siku luar `h-3.5 w-3.5` + titik berlian `rotate-45` di pojok) + garis aksen tengah atas/bawah tipis (`w-12 h-[2px]` gradasi emas transparan).
      - `UR`: 4 ornamen sudut prismatik/mutiara (siku luar `h-4 w-4` putih-rose/cyan + permata sudut `rotate-45` berkilau) + aksen mahkota/garis puncak tengah atas & bawah yang berbeda jelas dari `SSR`.
    - `glow` (grid) vs `revealGlow` (non-grid): shadow terukur di grid (tanpa blur berlebih), shadow berlapis warna rarity + `.holo-aura-pulse` di `reveal`/`preview`.
  - Terapkan modifier `.holo-animate` **hanya** saat `variant !== "grid" && !prefersReducedMotion`.
  - Terapkan `.holo-card-grid` saat `variant === "grid"`.
  - Sesuaikan layer foil & glare sesuai Keputusan 2:
    - `SSR`/`UR`: foil `mix-blend-color-dodge` + `.holo-foil-pattern` (non-grid) + `.holo-sheen-sweep` (non-grid; UR memakai dual-sweep) + glare interaktif (dengan warna glare disesuaikan: emas hangat untuk SSR, prismatik untuk UR).
    - `SR` (jika Opsi A dipilih): kilau satin lembut + glare halus hanya saat `variant !== "grid"`.
  - **Upgrade sisi belakang (`flippable`)**: samakan bahasa visual bingkai depan (outer metallic/prismatic frame + inner hairline + ornamen sudut sesuai rarity) agar saat dibalik kartu tetap terasa mewah, tanpa mengubah padding konten/scroll area teks.
  - Pastikan posisi ornamen sudut (`inset-2`) tidak menabrak badge `Top Slot` (`UR/SSR/NEW/xN`) maupun teks `Bottom Slot` pada lebar kartu terkecil (360px 2-kolom ≈ 155px).

### Langkah 3 — Master Audio Chain, Compressor, Noise Buffer & Synthetic Hall Reverb
- **File disentuh (1 file):**
  - `src/lib/sound.ts`
- **Perubahan konkret (infrastruktur internal `SoundManager`, API publik tidak berubah):**
  - Tambah node bus persisten yang dibuat lazy di `ensureAudioGraph(ctx)` (sekali per `AudioContext`):
    - `sfxMasterGain` (`GainNode`, default `0.85`)
    - `masterCompressor` (`DynamicsCompressorNode`: threshold `-14 dB`, knee `18 dB`, ratio `4`, attack `0.004 s`, release `0.18 s`) → mencegah clipping dan melindungi telinga.
    - `masterLimiterGain` (`GainNode`, `0.92`) → `ctx.destination`.
    - `reverbSendGain` (`GainNode`, `1.0`) → `convolver` (`ConvolverNode` dengan impulse stereo buatan 1,65 detik, pre-delay 18 ms, exponential decay + lowpass damping 4200 Hz, dibuat sekali di `createHallImpulseBuffer(ctx)`) → `reverbReturnGain` (`GainNode`, `0.42`) → `masterCompressor`.
    - `noiseBuffer` (`AudioBuffer` mono 1,5 detik white noise, dibuat sekali, dipakai ulang oleh `scheduleNoise()`).
  - Tambah helper internal bersih dengan pembersihan node otomatis (`onended` disconnect):
    - `scheduleTone(ctx, opts)` diperluas opsi: `reverbSend` (0–1), `pan` (-1..1 via `StereoPannerNode` bila tersedia, fallback aman), `filterType` (`lowpass`/`highpass`/`bandpass`), `filterEndHz` (filter sweep!), `q`, `releaseCurve`.
    - `scheduleNoise(ctx, opts)`: `AudioBufferSourceNode` → `BiquadFilterNode` (bandpass/highpass/lowpass dengan sweep frekuensi) → `GainNode` (envelope) → dry + reverb send. Berguna untuk whoosh, shimmer air, dan transient impact.
    - `scheduleChord(ctx, freqs, opts)`: helper untuk memainkan pad/fanfare berlapis dengan detune tipis & stereo spread kiri-kanan.
  - Pastikan `setMuted(true)` memutus/membisukan `sfxMasterGain` dan `reverbReturnGain` secara halus (`setTargetAtTime(0.0001, ...)` atau `linearRampToValueAtTime`) selain menghentikan BGM, dan memulihkan saat unmute — sehingga suara panjang (ekor reverb UR) langsung senyap jika user menekan mute.
  - Jika Keputusan 4 = Opsi A: hubungkan `bgmMasterGain` ke `masterCompressor` + tambahkan `bgmReverbSend` tipis (`0.14`) ke `reverbSendGain` (tetap di-disconnect bersih saat `stopBgm()`).

### Langkah 4 — Desain Ulang Seluruh SFX Gacha ("Lebih Megah" Berjenjang per Rarity)
- **File disentuh (1 file):**
  - `src/lib/sound.ts`
- **Perubahan konkret pada tiap metode SFX:**
  - `playClick()`: tetap cepat & renyah (~55 ms), 2 lapis (body sine `880→680 Hz` + click harmonic triangle `1760 Hz` super tipis), reverb `0` agar UI responsif.
  - `playFlip()`: nuansa kartu fisik/hologram berputar (~160 ms) — kombinasi bandpass-filtered noise whoosh (`900→2600 Hz`) + harmonic chime lembut (`360→720 Hz` triangle lowpass), reverb `0.12`.
  - `playPull()`: membangun ketegangan summon (~0,85 dtk) — sub-swell naik (`110→220 Hz`), shimmer riser detuned dual-oscillator (`261.63→783.99 Hz` & `392→1174.66 Hz` dengan lowpass filter sweep membuka `600→4200 Hz`), ditambah filtered noise riser halus menuju puncak, reverb `0.30`.
  - `playReveal(rarity)` — berjenjang jelas:
    - **`R`:** chime kristal tunggal hangat (C5 fundamental + overtone C6 sangat lembut, durasi ~0,28 dtk, reverb `0.18`).
    - **`SR`:** 3-nada ascending sparkle arpeggio (C5 → E5 → G5) dengan lapisan bell sine tipis + micro-shimmer noise highpass, stereo spread ringan, reverb `0.26`.
    - **`SSR`:** fanfare emas megah (~1,1 dtk) — warm impact bass (`98 Hz` G2) + 4-nada arpeggio heroik (C5 → E5 → G5 → C6) dengan 3 lapis (triangle body + detuned sine shimmer + octave bell) + final major triad pad (C5-E5-G5-C6) + golden sparkle noise burst, stereo spread lebar, reverb `0.40`.
    - **`UR`:** fanfare simfonik epik paling megah (~1,6 dtk) — deep cinematic sub-boom (`72→38 Hz`) + transient impact noise lowpass + ascending prismatic fanfare (C5 → E5 → G5 → B5 → D6 → E6) dengan chorus detune (`-9/+9 cents`) & stereo panning bergantian kiri-kanan + sustained celestial maj9 chord pad + high crystalline sparkle cascade (3–4 micro-chimes tinggi `2093–3136 Hz`), reverb `0.52`.
  - `playError()`: dua nada turun lembut & jelas (Eb4 → C4, triangle lowpass, durasi ~0,24 dtk, reverb `0.08`) agar tegas tapi tidak kasar.

### Langkah 5 — Penyelarasan Minor Pemanggil (Hanya Jika Diperlukan dari Hasil Cek Visual)
- **File disentuh (opsional, maksimal 1–2 file):**
  - `src/components/gacha/BannerView.tsx` (wadah featured UR preview di baris 597–615, jika glow baru `HoloCard` butuh sedikit penyesuaian padding agar tidak terpotong `overflow-hidden`).
  - `src/components/gacha/SummonAnimation.tsx` (wadah reveal di baris 574: `overflow-hidden` bisa memotong outer glow UR yang lebih megah — bila perlu ganti ke `overflow-visible` di sumbu vertikal sambil mempertahankan `overflow-x-clip` pada wrapper di baris 551 agar nol horizontal overflow).

---

## 3. Risiko Performa Grid & Strategi Mitigasi

| Risiko | Dampak pada Grid (hingga 120 kartu di Katalog) | Mitigasi Konkret |
|---|---|---|
| **Animasi CSS simultan pada puluhan kartu** (`background-position` pada rim SSR/UR + sheen sweep) | Main-thread/GPU repaint terus-menerus, drop FPS & baterai boros di HP kelas menengah. | Animasi `.holo-animate`, `.holo-sheen-sweep`, dan `.holo-aura-pulse` **hanya diaktifkan** untuk `variant !== "grid"`. Di `variant="grid"`, bingkai SSR/UR memakai gradasi multi-stop statis yang tetap mewah & kontras. |
| **Layer compositing & blend mode berlebihan** (`mix-blend-color-dodge`, `backdrop-filter`, `blur-xl`) | Memory GPU tinggi di mobile Safari/Chrome saat scroll cepat 120 kartu. | Tidak memakai `filter: blur(...)` atau `backdrop-filter` di dalam `HoloCard`. `mix-blend-color-dodge` pada grid dijaga tunggal & hanya untuk SSR/UR (bukan R/SR). `.holo-foil-pattern` hanya dirender di non-grid. |
| **Layout/Paint thrashing saat scroll atau hover** | Jank saat scroll daftar Katalog/Inventaris. | Tambah `contain: layout style paint;` pada root kartu `variant="grid"` (`.holo-card-grid`) agar perubahan paint tidak memicu recalculation halaman. |
| **Box-shadow berlapis dengan blur radius besar** | Rasterisasi mahal di HP jika diterapkan ke 120 elemen. | Di `variant="grid"`, gunakan shadow ringkas (1 lapis sedang). Shadow multi-layer & aura glow hanya untuk `reveal` & `preview` (1 kartu aktif). |
| **Overflow horizontal pada viewport 360px / 390px** | Kartu grid 2-kolom (~155px) bisa terpotong atau memicu scroll horizontal. | Seluruh bingkai, rim ganda, dan ornamen sudut berada **di dalam** kotak `aspect-[2/3]` dengan `overflow-hidden rounded-2xl`; tidak ada elemen pseudo/absolut dengan offset negatif di dalam `HoloCard`. |
| **Aksesibilitas `prefers-reduced-motion`** | Pengguna sensitif gerak terganggu oleh sheen/pulse/tilt. | Hormati `useReducedMotion()` di JS (matikan tilt & `.holo-animate`) dan `@media (prefers-reduced-motion: reduce)` di CSS (`animation: none !important;`). |
| **Kebocoran node Web Audio / Clipping** | Memori naik pada sesi pull panjang atau suara pecah saat spam klik / 10x pull cepat. | Gunakan 1 `ConvolverNode` & 1 `noiseBuffer` persisten; pasang handler `onended` untuk `disconnect()` tiap osilator/buffer source sementara; seluruh output melewati `DynamicsCompressorNode` sebelum `ctx.destination`. |

---

## 4. Langkah Verifikasi

### A. Static Check & Build
1. `npx tsc --noEmit` — harus exit code `0`, nol error tipe.
2. `npm run lint` — harus exit code `0`, nol warning/error baru.
3. `npm run build` — harus exit code `0` (memastikan Tailwind v4 memproses seluruh kelas kustom & tidak ada error SSR pada `SoundManager`).

### B. Smoke Test Rute (Local Server `next start` / `next dev`)
Verifikasi HTTP `200` pada rute utama tanpa console error / hydration mismatch:
- `/` (Beranda + BGM route)
- `/gacha` (BannerView + featured HoloCard `reveal` + BGM route)
- `/inventory` (redirect ke `/login` jika anonim, `200` jika login — atau cek halaman publik `/cards/[id]` untuk kartu `R`, `SR`, `SSR`, `UR`)
- `/login`, `/leaderboard`, `/missions`, `/history`

### C. Verifikasi Visual (Screenshot Desktop `1280×800` & Mobile `390×844` + cek `360px`)
Ambil dan periksa screenshot untuk:
1. **Grid 4 rarity (`R`, `SR`, `SSR`, `UR`)** di Katalog/Inventaris (desktop & mobile):
   - Hierarki bingkai `R < SR < SSR < UR` langsung terlihat jelas.
   - Ornamen sudut & rim ganda tidak menabrak badge (`UR`, `BARU`, `x2`) atau teks nama/seri.
   - `document.documentElement.scrollWidth <= window.innerWidth` (nol horizontal overflow).
2. **Preview & Detail (`variant="preview"`)** untuk `SR`, `SSR`, `UR` (sisi depan & setelah dibalik ke sisi belakang):
   - Bingkai depan & belakang serasi, sheen & foil tampak bersih, target tombol ≥44px tetap terjaga.
3. **Reveal (`variant="reveal"`)** di halaman `/gacha` (featured card) dan `SummonAnimation` (jika ada akun uji):
   - Outer glow tidak terpotong kasar oleh container.
4. **Mode `prefers-reduced-motion: reduce`** (emulasi via DevTools/Playwright):
   - Tidak ada animasi CSS berjalan, kartu tetap terlihat rapi dan megah secara statis.

### D. Verifikasi Rantai Audio (Inspeksi Kode + Uji Dengar Master)
Karena agen tidak dapat mendengar output speaker secara langsung, verifikasi dilakukan dalam dua tahap:
1. **Audit kode oleh agen:**
   - Pastikan tidak ada `AudioContext` dibuat saat SSR (`typeof window === "undefined"`).
   - Pastikan seluruh SFX melewati `sfxMasterGain -> masterCompressor -> masterLimiterGain -> ctx.destination` (plus cabang wet ke `ConvolverNode`).
   - Pastikan peak gain tiap lapis + threshold compressor (`-14 dB`, ratio `4:1`) menjamin output tidak clipping bahkan saat `playReveal("UR")` dipicu berulang.
   - Pastikan setiap node transient (`OscillatorNode`, `AudioBufferSourceNode`, `GainNode` per suara, `BiquadFilterNode` per suara, `StereoPannerNode`) diputus (`disconnect()`) di `onended` sehingga nol node bocor.
   - Pastikan `setMuted(true)` langsung membisukan ekor reverb/SFX & menghentikan BGM, dan `visibilitychange` tetap menghentikan BGM saat tab hidden.
2. **Checklist uji dengar oleh Master di perangkat lokal (sebelum push/deploy):**
   - Klik tombol UI (`playClick`) — renyah, tidak bising.
   - Balik kartu di preview (`playFlip`) — ada nuansa whoosh + chime halus.
   - Tekan tombol Pull (`playPull`) — terasa membangun ketegangan sebelum reveal.
   - Dengarkan reveal `R`, `SR`, `SSR`, dan `UR` — eskalasi kemegahan & ruang hall terasa jelas, tidak pecah/clipping di volume normal maupun tinggi.
   - Uji tombol Mute di Navbar — langsung senyap saat diklik di tengah fanfare/BGM, dan aktif lagi saat unmute.
   - Pindah tab browser saat di `/` atau `/gacha` — BGM langsung berhenti.

---

## Ringkasan Keputusan yang Menunggu Pilihan Master
Sebelum implementasi dimulai, mohon konfirmasi pilihan Master untuk 4 poin berikut (atau konfirmasi gunakan semua rekomendasi):
1. **Border R/SR:** **Opsi A** (Hierarki ketat — rekomendasi) atau **Opsi B** (Semua naik kelas bersama).
2. **Foil/sheen SR:** **Opsi A** (Satin halus khusus reveal/preview, grid polos — rekomendasi) atau **Opsi B** (Eksklusif SSR/UR).
3. **Reverb:** **Opsi A** (ConvolverNode impulse buatan — rekomendasi) atau **Opsi B** (Feedback delay sederhana).
4. **BGM:** **Opsi A** (Fokus SFX + sambungkan BGM ke compressor & reverb tipis — rekomendasi) atau **Opsi B** (Fokus SFX murni, BGM tidak disentuh).

---
