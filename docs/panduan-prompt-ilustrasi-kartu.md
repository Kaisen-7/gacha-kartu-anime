# Panduan & Rumus Prompt Ilustrasi Kartu Gacha

Kunci agar ratusan kartu gacha tetap terlihat berasal dari satu semesta yang sama adalah **mengunci blok *Style Anchor*** (gaya visual) secara identik di setiap prompt, lalu hanya menaikkan eskalasi pada **blok *Rarity Modifier*** (komposisi, pose, pencahayaan, latar, dan VFX).

---

## Struktur Rumus Dasar

Gunakan struktur modular ini sebagai template utama (disarankan menggunakan bahasa Inggris untuk hasil paling akurat di generator gambar seperti Midjourney/Niji, Flux, atau Stable Diffusion/Illustrious):

```text
[STYLE ANCHOR] + [KARAKTER & KOSTUM] + [FRAMING & POSE] + [PENCAHAYAAN] + [LATAR & VFX]
```

---

## 1. Kunci Konsistensi (*Style Anchor*)

Pilih satu gaya visual utama, lalu tempelkan kalimat ini **tanpa diubah sedikit pun** di awal setiap prompt—mulai dari kartu Common hingga SSR.

**Contoh *Style Anchor* (Gaya Anime Gacha Modern):**
```text
modern anime gacha game illustration, clean crisp lineart, vibrant cel-shading with soft painterly rendering, detailed expressive eyes, polished digital art, cohesive color harmony
```

> **Tips Konsistensi Ekstra:**
> * **Midjourney / Niji:** Tambahkan parameter `--sref [kode]` yang sama di semua gambar.
> * **Stable Diffusion / Flux:** Kunci di satu *checkpoint* dan *LoRA* gaya yang sama untuk seluruh proyek.

---

## 2. Matriks Variabel Pembeda per Tier

Gunakan tabel kata kunci ini untuk mengisi blok `[FRAMING & POSE]`, `[PENCAHAYAAN]`, dan `[LATAR & VFX]` sesuai kelangkaan kartu:

| Elemen | Common (C / N) | Rare (R) | Super Rare (SR) | Ultra Rare (SSR / UR) |
| :--- | :--- | :--- | :--- | :--- |
| **Framing** | `bust-up portrait`, `centered composition`, `eye-level` | `waist-up`, `cowboy shot`, `slight angle` | `three-quarter view`, `dynamic full-body`, `low angle` | `grand splash art`, `extreme low angle`, `dutch angle`, `foreshortening` |
| **Pose** | `standing still`, `neutral pose`, `looking at viewer` | `confident stance`, `holding weapon casually`, `turning back` | `dynamic action pose`, `mid-swing`, `flowing hair and cape` | `epic mid-air leap`, `unleashing ultimate skill`, `dramatic wind` |
| **Lighting** | `soft flat studio lighting`, `even illumination` | `soft rim light`, `warm sunlight`, `subtle shadows` | `dramatic chiaroscuro`, `volumetric lighting`, `strong contrast` | `cinematic epic lighting`, `god rays`, `intense glowing backlight`, `lens flare` |
| **Background** | `simple solid pastel background`, `minimal gradient` | `soft bokeh background`, `minimalist geometric pattern`, `blurred town` | `detailed scenic environment`, `atmospheric ruins`, `depth of field` | `breathtaking grand scenery`, `shattered sky`, `floating fortress`, `epic scale` |
| **VFX / Efek** | *(kosongkan)* | `subtle floating dust`, `soft sparkles` | `glowing weapon trail`, `floating embers`, `wind streaks` | `explosive elemental aura`, `intricate magic circles`, `shattering crystals`, `intense particle effects` |

---

## 3. Contoh Implementasi (1 Karakter di 4 Tier)

**Subjek Karakter:** `silver-haired female knight wearing navy and gold armor, holding a crystalline sword`

### Common (C) — Bersih, fokus wajah, tanpa distraksi
```text
modern anime gacha game illustration, clean crisp lineart, vibrant cel-shading with soft painterly rendering, detailed expressive eyes, silver-haired female knight wearing navy and gold armor, bust-up portrait, neutral calm expression, looking at viewer, soft flat studio lighting, simple light grey gradient background --ar 2:3
```

### Rare (R) — Mulai ada karakterisasi dan kedalaman ruang
```text
modern anime gacha game illustration, clean crisp lineart, vibrant cel-shading with soft painterly rendering, detailed expressive eyes, silver-haired female knight wearing navy and gold armor, resting a crystalline sword on her shoulder, waist-up cowboy shot, confident slight smile, soft rim light, blurred castle courtyard with subtle bokeh and floating dust motes --ar 2:3
```

### Super Rare (SR) — Aksi dinamis, pencahayaan kontras, mulai ada elemen
```text
modern anime gacha game illustration, clean crisp lineart, vibrant cel-shading with soft painterly rendering, detailed expressive eyes, silver-haired female knight wearing navy and gold armor, wielding a glowing blue crystalline sword, three-quarter dynamic combat stance, flowing hair and cape, dramatic volumetric lighting, strong rim light, detailed ancient stone ruins at twilight, glowing blue energy trail and wind streaks --ar 2:3
```

### Ultra Rare (SSR / UR) — *Splash art* sinematik penuh efek
```text
modern anime gacha game illustration, clean crisp lineart, vibrant cel-shading with soft painterly rendering, detailed expressive eyes, silver-haired female knight wearing ornate navy and gold armor, unleashing a massive glowing crystalline sword slash, full-body grand splash art, extreme low angle, foreshortening, epic mid-air pose, cinematic lighting, intense god rays and lens flare, shattered starry sky over a ruined cathedral, intricate glowing magic circles, swirling blue fire and shattering ice crystals --ar 2:3
```

---

## 4. Aturan Negative Prompt & Teknis

Agar aset bisa langsung masuk ke sistem bingkai CSS di website tanpa perlu banyak diedit manual:

1. **Wajib Blokir Elemen UI**
   Masukkan kata kunci ini di *Negative Prompt* (atau gunakan `--no` di Midjourney):
   ```text
   card frame, border, text, watermark, logo, signature, UI elements, stats, numbers, speech bubble, cropped head, bad anatomy
   ```

2. **Kunci Rasio Aspek Sejak Awal**
   Selalu gunakan rasio kartu standar **`2:3`** (atau `5:7`) di semua generasi agar tidak ada bagian kepala atau senjata yang terpotong saat masuk ke container grid.

3. **Sisakan *Breathing Room* untuk Kartu SSR**
   Jika berencana membuat efek *pop-out* atau *parallax* di frontend, tambahkan kata kunci berikut agar ujung kepala atau efek senjata tidak menempel mentok di pinggir kanvas:
   ```text
   full subject inside frame, slight margin around edges
   ```