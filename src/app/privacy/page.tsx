import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — AnimeCard Gacha",
  description:
    "Kebijakan privasi AnimeCard Gacha: data apa yang dikumpulkan saat masuk dengan Google, bagaimana data digunakan, dan hak pengguna.",
};

export default function PrivacyPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center overflow-x-clip bg-slate-950 px-4 py-6 text-slate-100 sm:py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(244,63,94,0.12),_transparent_50%),radial-gradient(circle_at_bottom_right,_rgba(99,102,241,0.12),_transparent_45%)]" />

      <div className="relative z-10 w-full max-w-3xl">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </Link>

        <div className="mt-6 rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-2xl backdrop-blur sm:mt-8 sm:p-10">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 shadow-lg shadow-rose-500/25">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Kebijakan Privasi
              </h1>
              <p className="text-sm text-slate-400">
                AnimeCard Gacha — terakhir diperbarui 11 Desember 2026
              </p>
            </div>
          </div>

          <div className="space-y-6 text-sm leading-relaxed text-slate-300">
            <section>
              <h2 className="mb-2 text-base font-bold text-white">
                1. Data yang kami kumpulkan
              </h2>
              <p>
                Saat Anda masuk dengan Google, kami menerima nama, alamat
                email, dan foto profil dari akun Google Anda. Selama bermain,
                kami juga menyimpan data permainan Anda: riwayat pull, koleksi
                kartu, status pity, streak harian, dan sisa limit pull harian.
                Kami tidak mengumpulkan data lain di luar yang diperlukan
                untuk menjalankan layanan ini.
              </p>
            </section>

            <section>
              <h2 className="mb-2 text-base font-bold text-white">
                2. Cara data digunakan &amp; visibilitas publik
              </h2>
              <p>
                Data Anda hanya digunakan untuk mengautentikasi Anda,
                menyimpan progres permainan Anda, dan menampilkan koleksi
                serta riwayat pull Anda. Papan peringkat kolektor menampilkan
                nama tampilan dan ringkasan statistik koleksi tanpa pernah
                membagikan atau menampilkan alamat email Anda. Fitur Profil
                Publik &amp; Showcase bersifat <em>opt-in</em> (secara default
                berstatus privat): bila Anda mengaktifkannya melalui halaman
                Inventaris, pengguna lain dapat melihat nama tampilan, bio
                singkat, statistik koleksi, dan maksimal 6 kartu showcase
                pilihan Anda; Anda dapat menonaktifkannya kembali kapan saja.
                Demikian pula, fitur{" "}
                <strong>Tautan Publik Hasil Pull</strong> (
                <code>/pull/[token]</code>) bersifat <em>opt-in</em> per hasil
                pull: tautan hanya dibuat bila Anda menekan tombol &ldquo;Bagikan
                Tautan&rdquo; pada ringkasan summon, hanya menampilkan kartu
                dari batch pull tersebut beserta nama tampilan dan waktu pull
                (tanpa alamat email maupun koleksi lain Anda), serta dapat Anda
                cabut kapan saja. Kami tidak menjual, menyewakan, atau
                membagikan data pribadi Anda kepada pihak ketiga untuk keperluan
                pemasaran.
              </p>
            </section>

            <section>
              <h2 className="mb-2 text-base font-bold text-white">
                3. Penyimpanan dan keamanan
              </h2>
              <p>
                Data permainan disimpan di database kami (Neon Postgres) dan
                autentikasi dikelola melalui Google OAuth. Kami menerapkan
                langkah keamanan yang wajar untuk melindungi data Anda, namun
                tidak ada layanan internet yang dapat menjamin keamanan
                mutlak.
              </p>
            </section>

            <section>
              <h2 className="mb-2 text-base font-bold text-white">
                4. Cookie dan sesi
              </h2>
              <p>
                Kami menggunakan cookie sesi untuk menjaga Anda tetap masuk
                dan menyimpan preferensi dasar. Menonaktifkan cookie dapat
                membuat Anda tidak dapat masuk atau bermain.
              </p>
            </section>

            <section>
              <h2 className="mb-2 text-base font-bold text-white">
                5. Hak Anda
              </h2>
              <p>
                Anda dapat meminta penghapusan akun dan seluruh data permainan
                Anda kapan saja dengan menghubungi kami melalui email di
                bawah. Permintaan penghapusan akan diproses dalam waktu yang
                wajar.
              </p>
            </section>

            <section>
              <h2 className="mb-2 text-base font-bold text-white">
                6. Perubahan kebijakan
              </h2>
              <p>
                Kebijakan ini dapat diperbarui dari waktu ke waktu. Perubahan
                material akan tercermin pada tanggal pembaruan di atas.
              </p>
            </section>

            <section>
              <h2 className="mb-2 text-base font-bold text-white">
                7. Kontak
              </h2>
              <p>
                Untuk pertanyaan tentang kebijakan ini atau permintaan
                penghapusan data, hubungi kami di{" "}
                <a
                  href="mailto:dipac.r31@gmail.com"
                  className="font-semibold text-white underline decoration-rose-400 underline-offset-4 hover:text-rose-300"
                >
                  dipac.r31@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
