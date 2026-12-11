"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";
import {
  getWibDateKey,
  getWibResetCountdown,
  type WibResetCountdown,
} from "@/lib/daily-limit";

export interface DailyResetCountdownProps {
  dailyRemaining: number;
  isLoggedIn: boolean;
  variant?: "inline" | "banner";
}

export function DailyResetCountdown({
  dailyRemaining,
  isLoggedIn,
  variant = "inline",
}: DailyResetCountdownProps) {
  const router = useRouter();
  const [countdown, setCountdown] = useState<WibResetCountdown | null>(null);
  const lastWibKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const initialNow = new Date();
    const initialKey = getWibDateKey(initialNow);

    if (lastWibKeyRef.current && lastWibKeyRef.current !== initialKey) {
      router.refresh();
    }
    lastWibKeyRef.current = initialKey;

    const tick = () => {
      const now = new Date();
      const currentKey = getWibDateKey(now);
      if (lastWibKeyRef.current && lastWibKeyRef.current !== currentKey) {
        lastWibKeyRef.current = currentKey;
        router.refresh();
      }
      setCountdown(getWibResetCountdown(now));
    };

    const immediateTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);

    return () => {
      window.clearTimeout(immediateTimer);
      window.clearInterval(interval);
    };
  }, [router]);

  const showUrgentWarning =
    Boolean(countdown?.isUrgent) && isLoggedIn && dailyRemaining > 0;

  if (variant === "banner") {
    if (!countdown || !showUrgentWarning) {
      return null;
    }

    return (
      <div
        role="status"
        className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 sm:text-sm"
      >
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            Pengingat reset harian: tersisa{" "}
            <strong className="text-white">{dailyRemaining} pull harian</strong>{" "}
            yang akan hangus pukul 00:00 WIB (Bonus Pull tetap aman).
          </span>
        </div>
        <span className="rounded-lg border border-amber-400/40 bg-slate-950/60 px-2.5 py-1 font-mono text-xs font-bold text-amber-200">
          {countdown.formatted}
        </span>
      </div>
    );
  }

  return (
    <p
      className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium sm:text-xs ${
        showUrgentWarning ? "text-amber-200" : "text-sky-100/90"
      }`}
    >
      <span className="whitespace-nowrap">Reset 00:00 WIB</span>
      <span
        className={`font-mono font-bold tabular-nums whitespace-nowrap ${
          showUrgentWarning ? "text-amber-200" : "text-white"
        }`}
      >
        {countdown ? countdown.formatted : "--:--:--"}
      </span>
    </p>
  );
}
