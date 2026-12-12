# PLAN — Addendum Polish Animasi Kartu & Cutscene Kartu Langka "Lebih Megah"

## Ringkasan Analisis Kode Saat Ini & Titik Integrasi

### 1. Kondisi Saat Ini
- `src/components/gacha/SummonAnimation.tsx` (935 baris):
  - **Fase `aura`** (`src/components/gacha/SummonAnimation.tsx#L408-L541`): orb tunggal berputar dengan durasi `R: 1050 ms`, `SR: 1250 ms`, `SSR: 1450 ms`, `UR: 1650 ms` (`prefers-reduced-motion`: `450 ms`). SSR memakai 2 cincin + 1 light sweep + 7 partikel bulat; UR memakai 2 cincin orbital + 1 sweep + 12 partikel bulat. Belum ada pembangunan ketegangan (*gather → climax → burst*).
  - **Fase `reveal`** (`src/components/gacha/SummonAnimation.tsx#L543-L755`): flip-in `rotateY: 180→0` dengan overshoot ringan, namun wadah reveal di `src/components/gacha/SummonAnimation.tsx#L574` memakai `overflow-hidden` yang memotong outer glow & cincin UR; pill `"ULTRA RARE SUMMON!!"` (`src/components/gacha/SummonAnimation.tsx#L553-L557`) tampil statis tanpa entri dramatis; belum ada flash cahaya, *god-rays*, maupun hujan sparkle.
  - **Fase `summary`** (`src/components/gacha/SummonAnimation.tsx#L757-L926`): seluruh kartu masuk dengan stagger identik (`idx * 0.04`) tanpa perayaan khusus bagi kartu `SSR`/`UR` yang didapat. Selain itu, `setTimeout` di `handleNextCard` (`src/components/gacha/SummonAnimation.tsx#L221-L224`) belum disimpan di `ref` untuk dibersihkan saat tombol **Lewati** ditekan.
- `src/components/gacha/HoloCard.tsx` (602 baris):
  - Tilt pegas (`stiffness: 260, damping: 24`) sudah menggerakkan `glareX`/`glareY` (`src/components/gacha/HoloCard.tsx#L142-L148`), tetapi lapisan foil `mix-blend-color-dodge` (`src/components/gacha/HoloCard.tsx#L375-L381`) masih statis (hanya berubah opacity), sehingga foil belum bereaksi terhadap sudut kemiringan kartu. Belum ada animasi idle untuk `SSR`/`UR` di mode preview.
- `src/app/globals.css` (104 baris): hanya memuat `holo-prismatic-shift`, `holo-gold-shift`, dan `holo-sheen-sweep` dengan blok `@media (prefers-reduced-motion: reduce)` di `src/app/globals.css#L98-L104`.
- `src/lib/sound.ts` & `src/components/gacha/BannerView.tsx`:
  - `soundManager.playPull()` dipicu di `src/components/gacha/BannerView.tsx#L167` saat tombol Pull ditekan (sebelum server merespons & `SummonAnimation` mount).
  - `soundManager.playReveal(card.rarity)` dipicu di `src/components/gacha/SummonAnimation.tsx#L202-L208` tepat saat `phase === "reveal" && flippedIn`.
  - `soundManager.playFlip()` dipicu di `src/components/gacha/HoloCard.tsx#L151` dan `src/components/gacha/CardPreviewModal.tsx#L118`.

### 2. Titik Integrasi dengan `PLAN-polish-border-sound.md`
Paket polish ini dieksekusi satu rangkaian (Langkah 1–4 dari `PLAN-polish-border-sound.md`, lalu Langkah A1–A5 dari dokumen ini — menggantikan Langkah 5 opsional di rencana sebelumnya):
1. **`src/app/globals.css`:** Langkah A1 menambahkan keyframes animasi kartu & cutscene di file yang sama setelah Langkah 1 (border keyframes), dan menyatukan semua kelas baru ke dalam satu blok `@media (prefers-reduced-motion: reduce)`.
2. **`src/components/gacha/HoloCard.tsx`:** Langkah A2 menumpang langsung di atas lapisan rim, foil, dan `.holo-aura-pulse` hasil Langkah 2 — menghubungkan foil & kilau tepi ke `glareX`/`glareY` serta menambahkan idle float khusus non-grid.
3. **`src/lib/sound.ts`:** **Nol perubahan API** pada `soundManager`. Timing visual cutscene A3–A4 diselaraskan langsung dengan durasi & momen SFX baru di Langkah 4 `PLAN-polish-border-sound.md`:
   - `playPull()` (~0,85 dtk riser) → menyambung ke fase `aura` (*gather → charge climax*).
   - `playReveal("R")` (~0,28 dtk chime) → flip cepat `0,38 dtk`, tanpa efek berat.
   - `playReveal("SR")` (~0,45 dtk arpeggio 3 nada) → flip `0,48 dtk` + 1 shockwave violet + sparkle ringan.
   - `playReveal("SSR")` (~1,1 dtk: bass impact `t=0` → arpeggio `0–0,24 dtk` → triad pad + golden sparkle `0,25–1,1 dtk`) → flash emas lembut `t=0` + flip overshoot `0–0,62 dtk` + banner slam `t=0,14 dtk` + burst & sparkle emas `0,05–1,05 dtk`.
   - `playReveal("UR")` (~1,6 dtk: deep sub-boom + impact noise `t=0` → fanfare 6 nada `0–0,42 dtk` → maj9 pad + crystalline sparkle cascade `0,4–1,6 dtk`) → flash prismatik terkendali + micro-shake teredam `0–0,26 dtk` + dual shockwave `t=0` + flip sinematik `0–0,76 dtk` + banner slam `t=0,16 dtk` + *god-rays* berputar + burst & hujan sparkle prismatik `0,08–1,55 dtk`.
   - `playFlip()` (~0,16 dtk whoosh + chime) → pegas flip `HoloCard` melintasi 90° tepat di puncak whoosh.
4. **`src/components/gacha/SummonAnimation.tsx` & `src/components/gacha/BannerView.tsx`:** Menuntaskan perbaikan clipping `overflow-hidden` (`src/components/gacha/SummonAnimation.tsx#L574`) sekaligus menjaga padding featured card di `src/components/gacha/BannerView.tsx` agar glow & idle animation tidak terpotong.

---

## 1. Empat Keputusan untuk Dipilih Master (Opsi A vs Opsi B)

### Keputusan 1 — Intensitas Dramatis Momen `UR`
- **Opsi A (Dramatis Terkendali: Flash + God-Rays + Micro-Shake Teredam + Hujan Sparkle — Rekomendasi):**
  - Saat kartu `UR` terbuka (`t=0`), muncul flash layar prismatik lembut (puncak `opacity: 0.55`, durasi cepat `260 ms` — bukan putih penuh 100% yang menyilaukan), *micro-shake* teredam pada stage reveal (`±4 px` max selama `260 ms`), sinar *god-rays* prismatik berputar di belakang kartu, dan hujan sparkle jatuh di sekitar kartu.
  - Pada `prefers-reduced-motion: reduce`: flash, shake, dan rotasi mati total (hanya halo statis + fade-in).
- **Opsi B (Elegan Tanpa Shake & Flash):**
  - Hanya *god-rays* pelan, cincin orbital, dan partikel radial tanpa flash layar dan tanpa guncangan.
- **Rekomendasi: Opsi A.**
  - **Alasan:** Selaras dengan sub-boom bass dan transient impact `playReveal("UR")` di `PLAN-polish-border-sound.md`. *Micro-shake* `±4 px` dan flash `0.55` memberi sensasi *impact* cutscene gacha AAA yang jelas membedakan `UR` dari `SSR`, namun tetap nyaman di mata dan aman secara aksesibilitas.

### Keputusan 2 — Teknologi Partikel: DOM/Motion vs Canvas 2D
- **Opsi A (DOM/Motion + CSS Keyframes Terkurasi — Rekomendasi):**
  - Partikel diekstrak ke komponen khusus `SummonEffects.tsx` memakai elemen DOM ringan (bentuk bintang 4-sudut / berlian CSS murni via `clip-path` atau `rotate-45`) yang hanya menganimasikan `transform` dan `opacity`.
  - Jumlah terukur: `SR` 6 partikel, `SSR` 14 burst + 8 sparkle jatuh, `UR` 20 burst + 16 sparkle jatuh.
- **Opsi B (Canvas 2D Murni):**
  - Elemen `<canvas>` penuh layar dengan loop `requestAnimationFrame` + fisika gravitasi/drag untuk 80–150+ partikel.
- **Rekomendasi: Opsi A.**
  - **Alasan:** Konsisten 100% dengan stack Motion proyek, nol risiko bug `devicePixelRatio` resize atau kebocoran loop `rAF` saat user menekan **Lewati**, mudah di-gate dengan `prefers-reduced-motion`, dan 20–36 elemen GPU-composited pada 1 layar modal (bukan grid) sudah cukup padat secara visual dan stabil 60 fps di ponsel kelas menengah.

### Keputusan 3 — Durasi Fase Aura `SSR`/`UR`
- **Opsi A (Perpanjang Tipis untuk Ketegangan — Rekomendasi):**
  - `R` (`1050 ms`) dan `SR` (`1250 ms`) tetap cepat agar 10-pull biasa tidak terasa lambat.
  - `SSR` naik tipis `1450 → 1750 ms` (+300 ms) dan `UR` naik `1650 → 2100 ms` (+450 ms) agar terbentuk 3 babak jelas: *gather* (energi terkumpul) → *climax* (orb bergetar/memadat + sinar menguat) → *burst* (pecah masuk reveal). Tombol **Lewati** tetap aktif sejak milidetik pertama.
- **Opsi B (Pertahankan Durasi Saat Ini):**
  - Tetap `R 1050 / SR 1250 / SSR 1450 / UR 1650 ms`.
- **Rekomendasi: Opsi A.**
  - **Alasan:** Penambahan 0,3–0,45 detik hanya terjadi ketika pemain mendapat `SSR`/`UR` (momen langka), memberi ruang napas bagi pembangunan ketegangan visual sebelum ledakan fanfare `playReveal`, tanpa membebani kecepatan pull harian.

### Keputusan 4 — Animasi Idle Kartu `SSR`/`UR` di Preview
- **Opsi A (Idle Melayang Halus + Glow Bernapas, Jeda Otomatis Saat Disentuh — Rekomendasi):**
  - Di `variant="preview"` (dan setelah kartu mendarat di `variant="reveal"`), kartu `SSR`/`UR` melayang vertikal sangat halus (`±4 px`, siklus `4,2 dtk`, CSS `transform: translateY`) dipadukan dengan denyut glow `.holo-aura-pulse`.
  - Otomatis berhenti/jeda saat `isActivePointer` aktif, saat kartu dibalik (`isFlipped`), pada `variant="grid"`, maupun saat `prefers-reduced-motion: reduce`.
- **Opsi B (Diam Total Sampai Disentuh):**
  - Kartu tidak memiliki gerak idle; baru bergerak saat disentuh/di-hover.
- **Rekomendasi: Opsi A.**
  - **Alasan:** Di perangkat mobile tidak ada interaksi hover mouse sebelum disentuh; gerak melayang halus membuat kartu `SSR`/`UR` langsung terasa "bernyawa" dan premium begitu modal preview terbuka, dengan biaya GPU nyaris nol (hanya 1 elemen aktif, murni `transform`).

---

## 2. Langkah Implementasi Atomik Berurutan

> **Pra-Langkah Wajib (sesuai `AGENTS.md` proyek):** Baca panduan relevan di `node_modules/next/dist/docs/` terkait Next.js 16 Client Components & Tailwind v4 sebelum menulis kode.

### Langkah A1 — Keyframes Animasi Kartu, God-Rays & Sparkle Rain di CSS
- **File disentuh (1 file):**
  - `src/app/globals.css`
- **Perubahan konkret:**
  - Tambahkan keyframes murni CSS (hanya `transform` dan `opacity`, bebas `width`/`height`/`top`/`left`/`filter` animasi):
    - `@keyframes holo-idle-float` + `.holo-idle-float`: gerak melayang halus `translate3d(0, 0, 0) → translate3d(0, -5px, 0) → translate3d(0, 0, 0)` durasi `4.2s ease-in-out infinite`.
    - `@keyframes summon-godrays-spin` + `.summon-godrays`: rotasi kontinu `rotate(0deg) → rotate(360deg)` (`14s linear infinite` untuk UR, `20s` untuk SSR) memakai `conic-gradient` CSS murni tanpa gambar.
    - `@keyframes summon-sparkle-fall` + `.summon-sparkle-fall`: jatuh vertikal `translate3d(0, -24px, 0) scale(0.4) → translate3d(0, 140px, 0) scale(0.95) → translate3d(0, 240px, 0) scale(0.2)` dengan kurva `opacity: 0 → 1 → 0`.
    - `.summon-star-4`: bentuk kilau bintang 4-sudut tajam via `clip-path: polygon(50% 0%, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0% 50%, 38% 38%)` (tanpa SVG/gambar).
  - **Jalur `prefers-reduced-motion`:** perbarui blok `@media (prefers-reduced-motion: reduce)` agar mematikan `.holo-idle-float`, `.summon-godrays`, dan `.summon-sparkle-fall` (`animation: none !important;`).

### Langkah A2 — Foil Reaktif Tilt, Pegas Flip Premium & Idle Float di `HoloCard`
- **File disentuh (1 file):**
  - `src/components/gacha/HoloCard.tsx`
- **Perubahan konkret:**
  - **Foil holografik reaktif gerakan (non-grid `SSR`/`UR`, serta satin halus `SR` jika Keputusan 2 plan border = Opsi A):**
    - Tambahkan `useMotionTemplate` berbasis `glareX` & `glareY` yang sudah ada untuk menggeser sudut/posisi gradasi foil (`backgroundPosition` atau `radial-gradient` spektral sekunder) secara real-time saat kartu di-tilt.
    - Tambahkan layer *edge specular sheen* tipis yang memantulkan cahaya pada sisi bingkai sesuai arah tilt (hanya aktif saat `isInteractive && !prefersReducedMotion`).
  - **Pegas tilt & flip terasa lebih hidup:**
    - Tuning spring tilt (`stiffness: 290, damping: 22, mass: 0.85`) agar terasa responsif namun berbobot, ditambah micro-scale lift halus (`scale: 1.02`) saat `isActivePointer` pada `reveal`/`preview`.
    - Tuning spring flip (`stiffness: 260, damping: 23`) agar momen kartu melintasi 90° sinkron dengan durasi ~160 ms `soundManager.playFlip()`.
  - **Idle float `SSR`/`UR` (jika Keputusan 4 = Opsi A):**
    - Terapkan kelas `.holo-idle-float` pada wrapper kartu **hanya** saat `(variant === "preview" || variant === "reveal") && (rarity === "SSR" || rarity === "UR") && !isActivePointer && !isFlipped && !prefersReducedMotion`.
  - **Jaminan Grid & Reduced-Motion:**
    - `variant="grid"` tidak menjalankan `useSpring`/foil reaktif/idle float sama sekali.
    - Saat `prefersReducedMotion === true`: tilt, foil reaktif, scale lift, dan idle float nonaktif; flip tetap instan (`duration: 0.01`).

### Langkah A3 — Komponen VFX & Partikel Cutscene Terpisah (`SummonEffects`)
- **File disentuh (1 file baru):**
  - `src/components/gacha/SummonEffects.tsx`
- **Perubahan konkret:**
  - Ekstrak dan tingkatkan seluruh elemen partikel, cincin, *god-rays*, flash, dan banner rarity dari `SummonAnimation.tsx` menjadi 3 sub-komponen terukur dengan prop `rarity: RarityValue` dan `reducedMotion: boolean`:
    1. **`SummonAuraEffects`**:
       - `R`: 1 cincin denyut biru lembut.
       - `SR`: 2 cincin ametis mengembang + 6 partikel lembut.
       - `SSR`: 2 cincin emas + 10 partikel bintang 4-sudut (`.summon-star-4`) bergerak *converge* ke pusat lalu *burst* di puncak aura + 2 light sweep bersilangan.
       - `UR`: 3 lapis cincin (2 orbital berlawanan arah + 1 cincin prisma tipis) + *god-rays* prismatik mulai menyala (`opacity: 0 → 0.55`) + 16 partikel bintang prismatik + *climax flash* singkat di akhir aura menuju reveal.
    2. **`SummonRevealEffects`**:
       - `R`: glow radial biru lembut (ringan, cepat).
       - `SR`: 1 shockwave ungu + 6 partikel bintang cepat.
       - `SSR`: flash emas terkendali (`opacity: 0 → 0.35 → 0`, `240 ms`) + 2 shockwave emas + *god-rays* emas lambat di belakang kartu + 14 partikel bintang burst + 8 sparkle jatuh (`.summon-sparkle-fall`).
       - `UR`: flash prismatik terkendali (`opacity: 0 → 0.55 → 0`, `260 ms`, sesuai Keputusan 1) + 2 shockwave + 2 cincin orbital berputar + *god-rays* prismatik berputar + 20 partikel bintang burst + 16 sparkle jatuh dengan variasi delay & ukuran.
    3. **`SummonRarityBanner`**:
       - Khusus `SSR` (`"SUPER SUPER RARE!"`) dan `UR` (`"ULTRA RARE SUMMON!!"`): animasi entri *slam-in* (`initial: { opacity: 0, scale: 1.38, y: -8 }`, `animate: { opacity: 1, scale: 1, y: 0 }`, delay `0.14s–0.16s`, spring tegas) + kilatan sheen tipis melintasi pill banner.
  - **Jalur `prefers-reduced-motion`:** saat `reducedMotion === true`, `SummonAuraEffects` dan `SummonRevealEffects` hanya merender halo gradasi statis (nol flash, nol rotasi, nol partikel bergerak), dan `SummonRarityBanner` tampil dengan fade-in sederhana (`duration: 0.15`).

### Langkah A4 — Integrasi Cutscene, Micro-Shake, Cleanup Timer & Summary Celebration
- **File disentuh (2 file):**
  - `src/components/gacha/SummonAnimation.tsx`
  - `src/components/gacha/BannerView.tsx` *(opsional minor: pastikan wrapper featured card punya ruang vertikal/horizontal aman untuk glow & idle float tanpa terpotong)*
- **Perubahan konkret di `src/components/gacha/SummonAnimation.tsx`:**
  - Perbarui `AURA_CONFIG` (`src/components/gacha/SummonAnimation.tsx#L46-L97`):
    - Sesuai Keputusan 3: `R: 1050 ms`, `SR: 1250 ms`, `SSR: 1750 ms`, `UR: 2100 ms` (`prefersReducedMotion`: `450 ms`).
    - `revealDurationSec`: `R: 0.38`, `SR: 0.48`, `SSR: 0.62`, `UR: 0.76` (selaras dengan `playReveal` per rarity).
  - Hapus array `SSR_PARTICLES`/`UR_PARTICLES` inline (`src/components/gacha/SummonAnimation.tsx#L99-L122`) dan gantikan blok efek inline aura/reveal dengan `SummonAuraEffects`, `SummonRevealEffects`, dan `SummonRarityBanner` dari `SummonEffects.tsx`.
  - Perbaiki container reveal (`src/components/gacha/SummonAnimation.tsx#L574`): ubah `overflow-hidden` menjadi `overflow-visible` di sumbu vertikal sementara stage wrapper (`src/components/gacha/SummonAnimation.tsx#L551`) tetap `overflow-x-clip` dan backdrop layer (`src/components/gacha/SummonAnimation.tsx#L376`) tetap `fixed inset-0 overflow-hidden` → efek *god-rays*/flash penuh layar tidak pernah memicu scroll horizontal.
  - Tambah *micro-shake* teredam pada wrapper reveal khusus `currentCard.rarity === "UR"` (jika Keputusan 1 = Opsi A): `animate={{ x: [0, -4, 4, -3, 2, 0], y: [0, 3, -3, 2, -1, 0] }}` (`duration: 0.26, ease: "easeOut"`), mati total saat `prefersReducedMotion`.
  - Upgrade kurva flip-in kartu reveal (`src/components/gacha/SummonAnimation.tsx#L650-L689`): overshoot berjenjang (`UR: scale [0.68, 1.08, 1]`, `SSR: [0.76, 1.05, 1]`, `SR: [0.84, 1.03, 1]`, `R: [0.92, 1]`) dengan easing `[0.16, 1, 0.3, 1]`.
  - **Perayaan di fase `summary`** (`src/components/gacha/SummonAnimation.tsx#L757-L823`):
    - Jika hasil pull memuat minimal 1 `UR` atau `SSR`, tampilkan pill sorotan perayaan di bawah judul (mis. `"Selamat! Mendapat X UR · Y SSR"`) dengan aksen gradien rarity tertinggi.
    - Pada item grid kartu `SSR`/`UR` di summary, berikan halo glow lembut di balik slot kartu + transisi masuk sedikit lebih menonjol (`scale: [0.88, 1.04, 1]`) dengan tetap menjaga `HoloCard variant="grid"` ringan.
  - **Keamanan tombol Lewati & cleanup timer:** simpan timeout `handleNextCard` (`src/components/gacha/SummonAnimation.tsx#L221`) di `useRef<ReturnType<typeof setTimeout> | null>` dan bersihkan pada `handleSkip()` serta unmount agar melewati animasi di tengah transisi tidak memicu bug state.

### Langkah A5 — Polish Transisi Masuk `CardPreviewModal`
- **File disentuh (1 file):**
  - `src/components/gacha/CardPreviewModal.tsx`
- **Perubahan konkret:**
  - Tambahkan transisi masuk halus berbasis Motion (`motion.div` + `useReducedMotion()`) pada backdrop (`opacity: 0 → 1`, `0.18s`) dan wadah kartu (`scale: 0.92 → 1, opacity: 0 → 1`, spring `stiffness: 300, damping: 26`), ditambah halo radial statis lembut di belakang kartu `SSR`/`UR` agar selaras dengan kesan megah `HoloCard variant="preview"`.
  - Jalur `prefers-reduced-motion`: hanya fade cepat (`0.12s`) tanpa perubahan `scale`.

---

## 3. Risiko Performa & Strategi Mitigasi

| Risiko | Dampak | Mitigasi Konkret |
|---|---|---|
| **Beban animasi merembet ke grid 120 kartu** | Drop FPS & scroll jank di Katalog/Inventaris. | Seluruh animasi baru (foil reaktif tilt, edge specular, `.holo-idle-float`, *god-rays*, partikel) **dibatasi ketat** hanya pada `variant="reveal"` / `variant="preview"` dan modal `SummonAnimation` (maksimal 1 kartu aktif). `variant="grid"` tetap statis dengan `contain: layout style paint;`. |
| **Overflow horizontal akibat *god-rays*, flash, atau micro-shake di viewport 360px/390px** | Muncul scrollbar horizontal atau layout bergeser di mobile. | Flash & *god-rays* layar penuh ditempatkan di dalam layer `fixed inset-0 overflow-hidden pointer-events-none`; stage reveal tetap `overflow-x-clip`; root overlay tetap `overflow-x-hidden`. Micro-shake `±4 px` berada di dalam container ter-clip sehingga `scrollWidth === innerWidth`. |
| **Overdraw GPU / blur berat pada partikel di mobile** | Frame drop saat reveal `UR` di HP kelas menengah. | Partikel bintang memakai warna solid + `clip-path` (`.summon-star-4`) tanpa `filter: blur()` atau `box-shadow` besar per partikel; jumlah dibatasi maksimal 36 elemen total (20 burst + 16 jatuh) dan langsung unmount setelah durasi selesai. |
| **Ketidaknyamanan visual bagi pengguna sensitif gerak** | Flash, micro-shake, dan rotasi dapat memicu pusing/motion sickness. | Semua jalur animasi (CSS & Motion) terikat ganda pada `useReducedMotion()` dan `@media (prefers-reduced-motion: reduce)`. Di mode ini: nol flash, nol shake, nol rotasi, nol idle float, durasi aura dipangkas ke `450 ms`. |
| **Desinkronisasi atau race condition saat klik cepat / tekan Lewati** | State `flippedIn` / `revealIndex` tertinggal atau `playReveal` berbunyi setelah masuk summary. | Simpan timeout transisi `handleNextCard` di `useRef` dan panggil `clearTimeout` di `handleSkip()` dan cleanup `useEffect`. Tombol **Lewati** (`min-h-[44px] min-w-[44px]`) tetap fixed di `z-30` di atas seluruh layer efek (`pointer-events-none`). |
| **10-pull terasa terlalu lama** | Pemain jenuh menunggu animasi berulang. | `R` (`0,38 dtk`) dan `SR` (`0,48 dtk`) tetap super cepat; perpanjangan aura hanya berlaku 1 kali di awal pull bila ada `SSR`/`UR`; tombol **Lewati** selalu tersedia di setiap fase. |

---

## 4. Langkah Verifikasi

### A. Static Check & Build
1. `npx tsc --noEmit` — exit code `0`, nol error tipe.
2. `npm run lint` — exit code `0`, nol warning/error baru.
3. `npm run build` — exit code `0` (memastikan Tailwind v4 memproses seluruh kelas kustom dan `SummonEffects.tsx` bersih dari masalah SSR).

### B. Smoke Test Rute
Verifikasi HTTP `200` dan nol console error / hydration mismatch pada:
- `/`, `/gacha`, `/cards/[id]` (untuk kartu `R`, `SR`, `SSR`, `UR`), `/login`, `/leaderboard`, `/missions`, `/history`, `/inventory`.

### C. Verifikasi Visual & Frame (Desktop `1280×800` & Mobile `390×844` + cek `360px`)
Ambil screenshot/frame pada momen kunci:
1. **Fase Aura `SSR` & `UR`:** orb, cincin, partikel bintang, dan label tampil tajam di tengah layar, nol overflow horizontal (`document.documentElement.scrollWidth <= window.innerWidth`).
2. **Momen Reveal `SSR` & `UR`:** flash terkendali, *god-rays*, shockwave, sparkle, banner slam-in, dan outer glow kartu tidak terpotong kasar oleh container; tombol aksi (`Bagikan`, `Detail`, `Kartu Berikutnya`, `Lewati`) tetap ≥44 px dan mudah dijangkau.
3. **Fase Summary 10-Pull:** sorotan kartu `SSR`/`UR` terlihat jelas dan rapi di desktop (5 kolom) maupun mobile (2 kolom).
4. **Preview Kartu `UR` (`CardPreviewModal` & `/cards/[id]`):** idle float halus, tilt 3D menggerakkan foil secara reaktif, flip ke sisi belakang lancar dan serasi dengan bingkai depan.
5. **Grid Katalog 120 Kartu:** tetap statis, ringan, dan bebas jank saat scroll.

### D. Uji Interaksi, Tombol Lewati, Reduced-Motion & Sinkronisasi Audio
1. **Uji tombol Lewati:** tekan **Lewati** di tengah fase `aura` dan di tengah transisi antar kartu di fase `reveal` → langsung berpindah bersih ke `summary` tanpa error console atau state tertinggal.
2. **Uji `prefers-reduced-motion: reduce`** (emulasi DevTools/Playwright): pastikan nol flash, nol micro-shake, nol rotasi *god-rays*, nol idle float, namun cutscene dan kartu tetap tampil rapi dan jelas.
3. **Audit & uji dengar sinkronisasi audio-visual (bersama Master di lokal sebelum push/deploy):**
   - `playPull()` selaras dengan masuknya fase `aura`.
   - `playReveal("SSR")` & `playReveal("UR")` selaras antara bass impact (`t=0`) dengan flash/shake/shockwave, dan antara sparkle cascade audio dengan hujan sparkle visual.
   - `playFlip()` selaras dengan pegas balik kartu di preview/reveal.

---

## Ringkasan 4 Keputusan Addendum Animasi yang Menunggu Pilihan Master
Mohon konfirmasi pilihan Master (atau konfirmasi gunakan semua rekomendasi bersama 4 keputusan di `PLAN-polish-border-sound.md`):
1. **Momen `UR`:** **Opsi A** (Flash terkendali + *god-rays* + *micro-shake* teredam + hujan sparkle — rekomendasi) atau **Opsi B** (Elegan tanpa shake & flash).
2. **Partikel:** **Opsi A** (DOM/Motion + CSS keyframes terkurasi di `SummonEffects.tsx` — rekomendasi) atau **Opsi B** (Canvas 2D murni).
3. **Durasi Aura `SSR`/`UR`:** **Opsi A** (Perpanjang tipis `SSR 1750 ms` / `UR 2100 ms`, `R`/`SR` tetap cepat — rekomendasi) atau **Opsi B** (Pertahankan durasi saat ini).
4. **Idle Kartu `SSR`/`UR` di Preview:** **Opsi A** (Melayang halus + glow bernapas, jeda otomatis saat disentuh — rekomendasi) atau **Opsi B** (Diam total sampai disentuh).

---
