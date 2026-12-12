# Rencana — Sound Effect Website Gacha (v3.1)

Perintah Master 2026-12-10 21:55 WIB: "Tambahkan sound efek juga biar tidak sepi".
Status: rencana singkat, eksekusi oleh Executor (Eiai Nano), push/deploy HANYA setelah Master menyetujui hasil verifikasi lokal (pola v2/v3).

## 1. Pendekatan

- **Suara disintesis dengan Web Audio API, tanpa file audio eksternal dan tanpa library baru.** Alasan: tanpa masalah lisensi, tanpa menambah ukuran unduhan, dan selalu tersedia (tidak ada request gagal).
- Semua suara hanya dipicu oleh aksi pengguna (klik/pull/flip/reveal), tidak ada autoplay saat halaman dimuat — sesuai kebijakan autoplay browser.
- Ada tombol mute di Navbar; preferensi tersimpan di `localStorage` (`gacha-sound-muted`), default suara AKTIF.

## 2. File Baru

### `src/lib/sound.ts` (baru)
- Singleton `SoundManager` dengan `AudioContext` yang dibuat malas (lazy) dan di-`resume()` pada gestur pengguna pertama.
- API: `playClick()`, `playFlip()`, `playPull()`, `playReveal(rarity: "R" | "SR" | "SSR" | "UR")`, `playError()`, `isMuted()`, `setMuted(b: boolean)`, `toggleMuted(): boolean`.
- Semua fungsi no-op bila muted atau bila `AudioContext` tidak tersedia; aman di SSR (guard `typeof window === "undefined"`).
- Desain suara (osilator + gain envelope, tanpa sampel):
  - `click`: tick pendek (~60 ms, sine 800 Hz, decay cepat).
  - `flip`: swish pendek (noise-ish: sawtooth 300→600 Hz, ~120 ms).
  - `pull`: whoosh naik (sine 200→900 Hz + gain swell, ~500 ms) saat summon dimulai.
  - `reveal("R")`: pluck lembut satu nada.
  - `reveal("SR")`: chime dua nada.
  - `reveal("SSR")`: arpeggio 4 nada + shimmer (detune tipis).
  - `reveal("UR")`: fanfare arpeggio 5 nada + boom rendah (sine 60 Hz) — paling epik.
  - `error`: nada turun pendek untuk pull gagal.

## 3. Titik Integrasi (modifikasi)

| File | Perubahan |
|---|---|
| `src/components/ui/Navbar.tsx` | Tambah tombol mute (ikon `Volume2` / `VolumeX` dari `lucide-react`, sudah dipakai proyek) di samping info limit; klik → `toggleMuted()` + `playClick()`; baca status awal dari `localStorage`. |
| `src/components/gacha/BannerView.tsx` | `handlePull(1)` / `handlePull(10)`: mainkan `playPull()` saat summon dimulai; bila `pullGacha` gagal → `playError()`. Tab banner, tombol "Detail Drop Rate", dan tombol tutup modal → `playClick()`. Strip Rate Up (klik kartu → preview) → `playClick()`. |
| `src/components/gacha/SummonAnimation.tsx` | Pada tiap langkah fase reveal (`revealOrder` R → SR → SSR → UR), mainkan `playReveal(rarity)` untuk kartu yang sedang di-reveal. Fase `summary` tidak berbunyi ulang. |
| `src/components/gacha/HoloCard.tsx` | Flip kartu (klik/ketuk) → `playFlip()`. |
| `src/components/gacha/CardPreviewModal.tsx` | Tombol "Lihat di Inventaris" dan "Tutup" → `playClick()`; flip di dalam modal memakai `playFlip()` yang sama dari `HoloCard`. |

## 4. Yang Tidak Diubah

- `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/gacha-rates.ts`, `src/actions/gacha.ts`, dan semua logika gacha (rate, pity, limit, konversi) — murni penambahan suara, tanpa perubahan perilaku.
- Tidak ada file audio baru di `public/`; tidak ada dependensi baru di `package.json`.

## 5. Verifikasi (wajib, seperti v3)

1. `npx tsc --noEmit` lolos.
2. `npm run lint` lolos tanpa warning.
3. `npm run build` lolos.
4. Smoke test lokal (`next start` + `curl`): `/`, `/gacha`, `/login` HTTP 200.
5. Playwright Chromium (desktop 1280×800 + mobile 390×844): tombol mute tampil di Navbar; klik mute mengubah `localStorage` dan ikon; klik tombol/tab di `/gacha` tidak menimbulkan console error / page error / request gagal; tanpa overflow baru.
6. Batasan yang wajib dicatat di laporan: suara reveal saat pull sungguhan dan suara flip di inventaris ber-sesi belum bisa diuji end-to-end tanpa login Google aktif (Playwright berjalan sebagai tamu); yang terverifikasi adalah jalur kode, tidak adanya error, dan perilaku toggle mute.

## 6. Langkah Eksekusi

1. Buat `src/lib/sound.ts` sesuai §2.
2. Integrasi Navbar (tombol mute).
3. Integrasi `BannerView` (pull, error, klik UI).
4. Integrasi `SummonAnimation` (reveal per rarity).
5. Integrasi `HoloCard` + `CardPreviewModal` (flip, klik).
6. Verifikasi §5 dan tulis laporan (format laporan selesai Executor seperti biasa).
7. JANGAN push ke GitHub / deploy Vercel — laporkan hasil verifikasi untuk persetujuan Master.
