"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserCheck, UserMinus, UserPlus } from "lucide-react";
import { toggleFollowUser } from "@/actions/follow";

export interface FollowButtonProps {
  targetUserId: string;
  initialIsFollowing: boolean;
  /** When true (e.g. target switched to private), only allow unfollowing and hide after unfollowed. */
  unfollowOnly?: boolean;
  onStatusChange?: (next: {
    isFollowing: boolean;
    followerCount: number;
  }) => void;
  size?: "md" | "sm";
}

export function FollowButton({
  targetUserId,
  initialIsFollowing,
  unfollowOnly = false,
  onStatusChange,
  size = "md",
}: FollowButtonProps) {
  const router = useRouter();
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (unfollowOnly && !isFollowing) {
    return null;
  }

  function handleClick() {
    if (isPending) return;
    setError(null);

    startTransition(async () => {
      const res = await toggleFollowUser(targetUserId);
      if (!res.ok) {
        setError(res.error);
        if (res.code === "PRIVATE_PROFILE") {
          router.refresh();
        }
        return;
      }

      setIsFollowing(res.isFollowing);
      onStatusChange?.({
        isFollowing: res.isFollowing,
        followerCount: res.followerCount,
      });
      router.refresh();
    });
  }

  const sizeClass =
    size === "sm"
      ? "min-h-[44px] px-3 py-1.5 text-xs sm:min-h-[36px]"
      : "min-h-[44px] w-full px-4 py-2 text-xs sm:w-auto";

  return (
    <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
      <button
        type="button"
        disabled={isPending}
        onClick={handleClick}
        data-testid="follow-toggle-button"
        aria-pressed={isFollowing}
        className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${sizeClass} ${
          unfollowOnly
            ? "border border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
            : isFollowing
              ? "border border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:border-rose-400/45 hover:bg-rose-500/15 hover:text-rose-200"
              : "bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 text-white shadow-lg hover:brightness-110"
        }`}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : unfollowOnly ? (
          <UserMinus className="h-4 w-4" />
        ) : isFollowing ? (
          <UserCheck className="h-4 w-4" />
        ) : (
          <UserPlus className="h-4 w-4" />
        )}
        <span>
          {isPending
            ? "Memproses..."
            : unfollowOnly
              ? "Berhenti Ikuti"
              : isFollowing
                ? "Mengikuti"
                : "Ikuti"}
        </span>
      </button>

      {error && (
        <p role="alert" className="text-[11px] font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
