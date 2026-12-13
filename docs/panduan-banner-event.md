# Panduan Visual & Rumus Prompt Banner Terbatas (Event Gacha)

Untuk **banner terbatas (*limited/event banner*)**, kamu perlu menyiapkan dua jenis visual dengan fungsi yang berbeda: **gambar banner utama** (untuk layar *summon/gacha*) dan **kartu karakter *limited*-nya** sendiri.

---

## 1. Gambar Banner Utama (Layar Gacha)

Berbeda dari kartu biasa yang vertikal (`2:3`), gambar banner event harus dirancang khusus untuk menjadi latar UI halaman gacha.

* **Rasio Lebar (Landscape):** Gunakan rasio **`16:9`** atau **`21:9`** (misalnya `1920×1080 px` atau `1600×700 px`) agar pas di layar desktop maupun mobile saat di-*crop*.
* **Wajib Ada *Negative Space* (Ruang Kosong):** Letakkan karakter utama di sisi **kanan** (atau agak ke kanan-tengah), lalu biarkan sisi **kiri** lebih kosong atau gelap. Ruang kosong di kiri ini digunakan untuk menaruh judul event, label *"LIMITED RATE-UP"*, *countdown timer*, dan tombol *Pull 1x / 10x* lewat HTML/CSS.
* **Hierarki Visual:** Jika banner memiliki 1 SSR utama dan 2–3 SR pendukung, buat karakter SSR berukuran paling besar di lapisan depan (*foreground*), sedangkan karakter SR lebih kecil atau agak transparan di latar belakang.
* **Pisahkan Teks dari Gambar:** Jangan menyuruh AI membuat teks judul banner. Generate gambarnya secara bersih, lalu tempel logo event, efek partikel, dan *badge* kelangkaan di frontend agar teks tetap tajam di semua ukuran layar dan mudah diubah saat *rerun*.

---

## 2. Beda Kartu *Limited Event* vs. SSR Reguler

Jika SSR reguler biasanya menonjolkan **kekuatan atau *lore* asli karakter** (pose bertarung epik, baju zirah/seragam utama), kartu *limited event* menang di **tema eksklusif dan kostum alternatif**:

* **Tema & Kostum Khusus:** Karakter yang sama memakai pakaian yang tidak ada di pool reguler (misalnya *Summer/Beach*, *Festival/Yukata*, *Halloween/Gothic*, *Winter/Christmas*, atau *Cyberpunk*).
* **Palet Warna Dominan:** Memiliki warna khas event yang sangat kontras dengan kartu biasa—misalnya biru cerah & kuning untuk *Summer*, atau merah & emas untuk *Lunar/Festival*.
* **Komposisi Lebih "Bercerita":** Tidak harus selalu pose bertarung. Banyak kartu *limited* justru memakai pose interaktif, sudut pandang *close-up* sinematik, atau suasana perayaan yang terasa lebih personal.

---

## 3. Rumus Prompt Banner Event (Landscape)

Gunakan struktur ini agar AI otomatis menyisakan ruang untuk teks UI di sebelah kiri:

```text
[STYLE ANCHOR] + [KARAKTER & KOSTUM EVENT] + [POSISI KANAN & RUANG KOSONG KIRI] + [TEMA & ATMOSFER EVENT] --ar 16:9
```

### Variabel Tema Event Populer

| Tema Event | Kata Kunci Kostum & Properti | Kata Kunci Latar & VFX |
| :--- | :--- | :--- |
| **Summer / Pantai** | `stylish summer resort outfit`, `sun hat`, `holding tropical drink` | `bright sunny beach`, `crystal clear turquoise ocean`, `water splashes`, `vibrant sunlight`, `lens flare` |
| **Festival / Tahun Baru** | `ornate crimson and gold kimono/dress`, `holding paper fan or lantern` | `night festival sky`, `glowing floating lanterns`, `colorful fireworks bursting`, `warm golden bokeh` |
| **Halloween / Gothic** | `gothic witch attire`, `lace and ribbons`, `holding glowing staff` | `full blood moon`, `haunted Victorian castle`, `purple mist`, `floating jack-o'-lanterns`, `bats` |
| **Winter / Natal** | `cozy luxury winter coat with fur trim`, `red scarf`, `ice crystals` | `snowy twilight city`, `glowing Christmas lights`, `falling snowflakes`, `aurora borealis sky` |

### Contoh Prompt Banner Event Lengkap (Tema Festival Malam)

```text
modern anime gacha game illustration, clean crisp lineart, vibrant cel-shading with soft painterly rendering, detailed expressive eyes, silver-haired female knight wearing an ornate crimson and gold festival kimono, smiling warmly while holding a glowing paper lantern, positioned on the right side of the frame, expansive dark negative space on the left side for UI text, night sky filled with vibrant golden fireworks and floating lanterns, glowing warm bokeh, festive atmosphere, cinematic wide composition --ar 16:9
```

---

## 4. Negative Prompt & Tips Integrasi UI

* **Blokir Teks & UI Acak:** Selalu gunakan *Negative Prompt* (atau `--no` di Midjourney) agar hasil gambar bersih untuk ditempel elemen web:
  ```text
  text, title, logo, watermark, signature, UI elements, buttons, card frame, border, speech bubble, bad anatomy
  ```
* **Tambahkan *Gradient Overlay* di CSS:** Meskipun AI sudah menyisakan ruang gelap di sisi kiri, tambahkan lapisan gradien gelap transparan (`linear-gradient(to right, rgba(0,0,0,0.8), transparent)`) di frontend agar teks judul event dan tombol *gacha* selalu terbaca jelas.