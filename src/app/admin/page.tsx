import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getAdminUser } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/ui/Navbar";
import {
  createCard,
  grantBonusPulls,
  toggleBannerActive,
  toggleUserAdmin,
  updateBannerDates,
  updateCard,
} from "./actions";

export const metadata = { title: "Dashboard Admin — Gacha Kartu Anime" };

const inputCls =
  "w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500";
const btnCls =
  "inline-flex min-h-[40px] items-center justify-center rounded-lg bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 px-4 text-sm font-bold text-white hover:brightness-110";
const ghostBtn =
  "inline-flex min-h-[36px] items-center rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10";

function wibDate(d: Date | null): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
}

async function AdminContent({ search }: { search: string }) {
  const admin = await getAdminUser();
  if (!admin) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-white">Dashboard Admin</h1>
        <p className="mt-3 text-sm text-slate-400">
          Halaman ini hanya untuk admin. Masuk dengan akun Google admin Master,
          lalu buka lagi halaman ini.
        </p>
        <Link href="/login" className={`${btnCls} mt-6`}>
          Masuk dengan Google
        </Link>
      </main>
    );
  }

  const [userCount, cardCount, bannerCount, pullCount, banners, cards, users] =
    await Promise.all([
      prisma.user.count(),
      prisma.card.count(),
      prisma.banner.count({ where: { isActive: true } }),
      prisma.pullHistory.count(),
      prisma.banner.findMany({
        orderBy: [{ isActive: "desc" }, { endDate: "asc" }],
        include: { _count: { select: { cards: true } } },
      }),
      prisma.card.findMany({
        where: search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { series: { contains: search, mode: "insensitive" } },
              ],
            }
          : undefined,
        orderBy: [{ rarity: "asc" }, { name: "asc" }],
        take: 60,
      }),
      prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          bonusPulls: true,
          currentStreak: true,
          isAdmin: true,
          _count: { select: { pullHistories: true, inventory: true } },
        },
      }),
    ]);

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Dashboard Admin</h1>
        <p className="mt-1 text-sm text-slate-400">
          Halo, {admin.name ?? "Admin"}. Kelola banner, kartu, dan pemain di sini.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Pemain", userCount],
          ["Kartu", cardCount],
          ["Banner Aktif", bannerCount],
          ["Total Pull", pullCount],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
            <p className="mt-1 text-2xl font-extrabold text-white">{value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-white">Banner</h2>
        <div className="mt-4 space-y-3">
          {banners.map((b) => (
            <div key={b.id} className="flex flex-col gap-3 rounded-xl border border-white/10 bg-slate-950/70 p-3 sm:flex-row sm:items-center">
              <Image src={b.imageUrl} alt={b.title} width={112} height={63} className="h-[63px] w-28 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{b.title}</p>
                <p className="text-xs text-slate-400">
                  {b._count.cards} kartu · {b.isActive ? "Aktif" : "Nonaktif"} ·{" "}
                  {wibDate(b.startDate)} — {b.endDate ? wibDate(b.endDate) : "permanen"}
                </p>
                <form action={updateBannerDates} className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={b.id} />
                  <label className="text-[11px] text-slate-400">
                    Mulai
                    <input type="date" name="startDate" defaultValue={wibDate(b.startDate)} className={`${inputCls} mt-1 w-auto py-1.5`} />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    Berakhir (kosong = permanen)
                    <input type="date" name="endDate" defaultValue={wibDate(b.endDate)} className={`${inputCls} mt-1 w-auto py-1.5`} />
                  </label>
                  <button className={ghostBtn}>Simpan Tanggal</button>
                </form>
              </div>
              <form action={toggleBannerActive}>
                <input type="hidden" name="id" value={b.id} />
                <button className={ghostBtn}>{b.isActive ? "Nonaktifkan" : "Aktifkan"}</button>
              </form>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-white">Tambah Kartu Baru</h2>
        <p className="mt-1 text-xs text-slate-400">
          Gambar kartu baru dipilih Master dari kandidat berkualitas yang saya carikan
          terlebih dahulu, lalu URL/path gambar terpilih diisi di sini.
        </p>
        <form action={createCard} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input name="name" required placeholder="Nama karakter" className={inputCls} />
          <input name="series" required placeholder="Seri (anime/game)" className={inputCls} />
          <input name="imageUrl" required placeholder="URL gambar terpilih (/cards/... atau https://...)" className={`${inputCls} sm:col-span-2`} />
          <select name="rarity" className={inputCls} defaultValue="SSR">
            {["UR", "SSR", "SR", "R"].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select name="bannerId" className={inputCls} defaultValue="">
            <option value="">Tanpa banner (tambah nanti)</option>
            {banners.filter((b) => b.isActive).map((b) => (
              <option key={b.id} value={b.id}>{b.title}</option>
            ))}
          </select>
          <input name="description" placeholder="Deskripsi singkat (opsional)" className={`${inputCls} sm:col-span-2`} />
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" name="isLimited" className="h-4 w-4" /> Kartu limited/event
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" name="isRateUp" className="h-4 w-4" /> Rate-up di banner terpilih
          </label>
          <button className={`${btnCls} sm:col-span-2`}>Tambah Kartu</button>
        </form>
      </section>

      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-white">Kartu ({cardCount})</h2>
          <form className="flex gap-2">
            <input name="q" defaultValue={search} placeholder="Cari nama/seri..." className={`${inputCls} w-48`} />
            <button className={ghostBtn}>Cari</button>
          </form>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {cards.map((c) => (
            <form key={c.id} action={updateCard} className="flex gap-3 rounded-xl border border-white/10 bg-slate-950/70 p-3">
              <input type="hidden" name="id" value={c.id} />
              <Image src={c.imageUrl} alt={c.name} width={72} height={108} className="h-[108px] w-[72px] shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex gap-2">
                  <input name="name" defaultValue={c.name} className={inputCls} aria-label="Nama" />
                  <select name="rarity" defaultValue={c.rarity} className={`${inputCls} w-24`} aria-label="Rarity">
                    {["UR", "SSR", "SR", "R"].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <input name="series" defaultValue={c.series} className={inputCls} aria-label="Seri" />
                <input name="imageUrl" defaultValue={c.imageUrl} className={inputCls} aria-label="URL gambar" />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input type="checkbox" name="isLimited" defaultChecked={c.isLimited} className="h-4 w-4" /> Limited
                  </label>
                  <button className={ghostBtn}>Simpan</button>
                </div>
              </div>
            </form>
          ))}
        </div>
        {cards.length === 60 && (
          <p className="mt-3 text-xs text-slate-500">Menampilkan 60 kartu pertama — gunakan pencarian untuk kartu lain.</p>
        )}
      </section>

      <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-white">Pemain</h2>
        <div className="mt-4 space-y-2">
          {users.map((u) => (
            <div key={u.id} className="flex flex-col gap-2 rounded-xl border border-white/10 bg-slate-950/70 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">
                  {u.name ?? "(tanpa nama)"}
                  {u.isAdmin && <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">ADMIN</span>}
                </p>
                <p className="truncate text-xs text-slate-400">
                  {u.email} · {u._count.pullHistories} pull · {u._count.inventory} kartu · bonus {u.bonusPulls} · streak {u.currentStreak}
                </p>
              </div>
              <form action={grantBonusPulls} className="flex items-center gap-2">
                <input type="hidden" name="userId" value={u.id} />
                <input name="amount" type="number" placeholder="+bonus" className={`${inputCls} w-24 py-1.5`} aria-label="Jumlah bonus pull" />
                <button className={ghostBtn}>Beri Bonus</button>
              </form>
              <form action={toggleUserAdmin}>
                <input type="hidden" name="userId" value={u.id} />
                <button className={ghostBtn}>{u.isAdmin ? "Cabut Admin" : "Jadikan Admin"}</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Navbar user={null} />
      <Suspense fallback={<div className="mx-auto w-full max-w-6xl px-4 py-12"><div className="h-40 animate-pulse rounded-2xl bg-slate-900" /></div>}>
        <AdminSearch searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AdminSearch({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  return <AdminContent search={q ?? ""} />;
}
