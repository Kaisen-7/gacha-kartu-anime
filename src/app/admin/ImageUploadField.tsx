"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

/**
 * Upload gambar dari perangkat: dikompres di browser (maks lebar 900px,
 * JPEG) lalu disimpan sebagai data URL di field imageUrl.
 */
export function ImageUploadField({ className }: { className?: string }) {
  const [value, setValue] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 900 / bitmap.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.fillStyle = "#020617";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      if (dataUrl.length > 900_000) {
        setError("Gambar terlalu besar setelah kompresi, coba gambar lain.");
        return;
      }
      setValue(dataUrl);
      setPreview(dataUrl);
    } catch {
      setError("Gagal membaca gambar, coba file lain.");
    }
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white hover:bg-white/10"
        >
          <ImagePlus className="h-4 w-4" />
          Upload Gambar dari Perangkat
        </button>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Pratinjau gambar kartu"
            className="h-20 w-14 rounded-lg border border-white/20 object-cover"
          />
        )}
        <span className="text-xs text-slate-400">
          {preview
            ? "Gambar siap dipakai untuk kartu ini."
            : "atau isi URL/path gambar manual di bawah."}
        </span>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
        }}
      />
      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      <input
        name="imageUrl"
        required
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="URL gambar terpilih (/cards/... atau https://...)"
        className="mt-3 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
      />
    </div>
  );
}
