import { prisma } from "@/lib/prisma";

const WINDOW_MS = 60_000;
export const PULL_RATE_LIMIT_PER_USER = 20;
export const PULL_RATE_LIMIT_PER_IP = 60;

interface RateLimitBucketResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

async function consumeRateLimitBucket(
  key: string,
  limit: number,
  now: Date
): Promise<RateLimitBucketResult> {
  const cutoff = new Date(now.getTime() - WINDOW_MS);

  const rows = await prisma.$queryRaw<
    Array<{ count: number; windowStart: Date }>
  >`
    INSERT INTO "PullRateLimit" ("key", "count", "windowStart")
    VALUES (${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "PullRateLimit"."windowStart" <= ${cutoff} THEN 1
        ELSE "PullRateLimit"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "PullRateLimit"."windowStart" <= ${cutoff} THEN ${now}
        ELSE "PullRateLimit"."windowStart"
      END
    RETURNING "count", "windowStart"
  `;

  const row = rows[0];
  if (!row) {
    return { allowed: true };
  }

  if (row.count > limit) {
    const windowEndMs = new Date(row.windowStart).getTime() + WINDOW_MS;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowEndMs - now.getTime()) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true };
}

/**
 * Enforces sliding/fixed 60-second pull rate limits per userId (20/min) and per IP (60/min)
 * backed by the PullRateLimit table in Neon PostgreSQL.
 */
export async function checkPullRateLimit(options: {
  userId: string;
  ip?: string | null;
  now?: Date;
}): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const now = options.now ?? new Date();

  const normalizedIp = options.ip?.trim();
  const [userResult, ipResult] = await Promise.all([
    consumeRateLimitBucket(
      `user:${options.userId}`,
      PULL_RATE_LIMIT_PER_USER,
      now
    ),
    normalizedIp
      ? consumeRateLimitBucket(`ip:${normalizedIp}`, PULL_RATE_LIMIT_PER_IP, now)
      : Promise.resolve({ allowed: true } as RateLimitBucketResult),
  ]);
  if (!userResult.allowed) return userResult;
  if (!ipResult.allowed) return ipResult;

  return { allowed: true };
}
