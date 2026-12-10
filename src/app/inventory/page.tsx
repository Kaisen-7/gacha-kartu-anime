import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { RarityValue } from "@/lib/gacha-rates";
import { Navbar } from "@/components/ui/Navbar";
import {
  InventoryGrid,
  type InventoryItem,
} from "@/components/gacha/InventoryGrid";

const RARITY_ORDER: Record<RarityValue, number> = {
  UR: 4,
  SSR: 3,
  SR: 2,
  R: 1,
};

async function InventoryContent() {
  const session = await getServerSession();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;
  let userSummary: {
    name?: string | null;
    email?: string | null;
    coins: number;
  } | null = null;
  let items: InventoryItem[] = [];
  let dbOffline = false;

  try {
    const [user, userCards] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true, coins: true },
      }),
      prisma.userCard.findMany({
        where: { userId },
        include: { card: true },
        orderBy: { obtainedAt: "desc" },
      }),
    ]);

    if (user) {
      userSummary = user;
    }

    items = userCards
      .map((uc) => ({
        id: uc.id,
        cardId: uc.cardId,
        quantity: uc.quantity,
        name: uc.card.name,
        series: uc.card.series,
        rarity: uc.card.rarity as RarityValue,
        imageUrl: uc.card.imageUrl,
        description: uc.card.description,
        isLimited: uc.card.isLimited,
      }))
      .sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
  } catch {
    dbOffline = true;
  }

  return (
    <>
      <Navbar user={userSummary} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Inventaris Koleksi
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Lihat seluruh kartu anime yang telah Anda kumpulkan beserta jumlah
            duplikatnya.
          </p>
        </div>

        {dbOffline ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
            Database belum dapat dihubungi. Pastikan{" "}
            <code className="font-mono">DATABASE_URL</code> valid dan tabel
            sudah didorong via <code className="font-mono">prisma db push</code>.
          </div>
        ) : (
          <InventoryGrid items={items} />
        )}
      </main>
    </>
  );
}

export default function InventoryPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-4 py-12">
            <div className="h-12 w-64 animate-pulse rounded-xl bg-slate-900" />
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
              <div className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-900" />
            </div>
          </div>
        }
      >
        <InventoryContent />
      </Suspense>
    </div>
  );
}
