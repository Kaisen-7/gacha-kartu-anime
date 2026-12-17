"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Gift } from "lucide-react";
import { claimDailyLoginReward } from "@/actions/login-calendar";

export function LoginBonusBanner({
  dayIndex,
  rewardPulls,
}: {
  dayIndex: number;
  rewardPulls: number;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "claiming" | "done" | "error">(
    "idle"
  );
  const [message, setMessage] = useState<string | null>(null);

  async function handleClaim() {
    setState("claiming");
    try {
      const res = await claimDailyLoginReward();
      if (res.ok) {
        setState("done");
        setMessage(`+${res.rewardPulls} Bonus Pull masuk. Sampai jumpa besok!`);
        router.refresh();
      } else {
        setState("error");
        setMessage(res.error);
      }
    } catch {
      setState("error");
      setMessage("Gagal mengklaim, coba lagi.");
    }
  }

  return (
    <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
          <Gift className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-bold text-white">
            Bonus Login Hari ke-{dayIndex}: +{rewardPulls} Bonus Pull
          </p>
          <p className="mt-0.5 text-xs text-emerald-200/80">
            {message ??
              "Klaim sekarang, lanjutkan sampai Hari ke-7 untuk bonus terbesar +12."}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleClaim}
        disabled={state === "claiming" || state === "done"}
        className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-5 text-sm font-bold text-white shadow-md shadow-emerald-500/25 transition hover:brightness-110 disabled:opacity-60"
      >
        <CalendarCheck className="h-4 w-4" />
        {state === "done"
          ? "Sudah Diklaim"
          : state === "claiming"
            ? "Mengklaim..."
            : "Klaim Bonus"}
      </button>
    </div>
  );
}
