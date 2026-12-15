"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import type { Rarity } from "@prisma/client";

const RARITIES: Rarity[] = ["UR", "SSR", "SR", "R"];

function str(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

export async function toggleBannerActive(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const banner = await prisma.banner.findUnique({ where: { id } });
  if (!banner) return;
  await prisma.banner.update({
    where: { id },
    data: { isActive: !banner.isActive },
  });
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/gacha");
}

export async function updateBannerDates(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const start = str(form, "startDate");
  const end = str(form, "endDate");
  await prisma.banner.update({
    where: { id },
    data: {
      ...(start ? { startDate: new Date(`${start}T00:00:00+07:00`) } : {}),
      endDate: end ? new Date(`${end}T23:59:59+07:00`) : null,
    },
  });
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/gacha");
}

export async function createCard(form: FormData) {
  await requireAdmin();
  const name = str(form, "name");
  const series = str(form, "series");
  const imageUrl = str(form, "imageUrl");
  const rarity = str(form, "rarity") as Rarity;
  const bannerId = str(form, "bannerId");
  if (!name || !series || !imageUrl || !RARITIES.includes(rarity)) return;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const card = await prisma.card.create({
    data: {
      id: `card-${slug}-${rarity.toLowerCase()}-${Date.now().toString(36)}`,
      name,
      series,
      imageUrl,
      rarity,
      description: str(form, "description") || null,
      isLimited: form.get("isLimited") === "on",
    },
  });
  if (bannerId) {
    await prisma.bannerCard.create({
      data: { bannerId, cardId: card.id, isRateUp: form.get("isRateUp") === "on" },
    });
  }
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/gacha");
}

export async function updateCard(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const rarity = str(form, "rarity") as Rarity;
  await prisma.card.update({
    where: { id },
    data: {
      name: str(form, "name") || undefined,
      series: str(form, "series") || undefined,
      imageUrl: str(form, "imageUrl") || undefined,
      ...(RARITIES.includes(rarity) ? { rarity } : {}),
      isLimited: form.get("isLimited") === "on",
    },
  });
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/gacha");
}

export async function grantBonusPulls(form: FormData) {
  await requireAdmin();
  const userId = str(form, "userId");
  const amount = Number(str(form, "amount"));
  if (!userId || !Number.isFinite(amount) || amount === 0) return;
  await prisma.user.update({
    where: { id: userId },
    data: { bonusPulls: { increment: Math.trunc(amount) } },
  });
  revalidatePath("/admin");
}

export async function toggleUserAdmin(form: FormData) {
  const admin = await requireAdmin();
  const userId = str(form, "userId");
  if (!userId || userId === admin.id) return;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await prisma.user.update({
    where: { id: userId },
    data: { isAdmin: !user.isAdmin },
  });
  revalidatePath("/admin");
}
