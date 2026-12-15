import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Returns the admin user, or null when the visitor is not an admin. */
export async function getAdminUser() {
  const session = await getServerSession();
  const userId = session?.user?.id;
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, isAdmin: true },
  });
  return user?.isAdmin ? user : null;
}

export async function requireAdmin() {
  const admin = await getAdminUser();
  if (!admin) throw new Error("Akses admin ditolak.");
  return admin;
}
