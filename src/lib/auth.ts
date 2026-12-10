import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
const discordClientId = process.env.DISCORD_CLIENT_ID?.trim() ?? "";
const discordClientSecret = process.env.DISCORD_CLIENT_SECRET?.trim() ?? "";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret:
    process.env.BETTER_AUTH_SECRET?.trim() ||
    "dev-only-fallback-secret-change-in-production",
  baseURL: process.env.BETTER_AUTH_URL?.trim() || "http://localhost:3000",
  socialProviders: {
    ...(googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : {}),
    ...(discordClientId && discordClientSecret
      ? {
          discord: {
            clientId: discordClientId,
            clientSecret: discordClientSecret,
          },
        }
      : {}),
  },
  plugins: [nextCookies()],
});

export function getAuthProviderStatus() {
  return {
    googleConfigured: Boolean(googleClientId && googleClientSecret),
    discordConfigured: Boolean(discordClientId && discordClientSecret),
  };
}

export async function getServerSession() {
  try {
    const reqHeaders = await headers();
    return await auth.api.getSession({ headers: reqHeaders });
  } catch {
    return null;
  }
}
