"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { soundManager } from "@/lib/sound";

const BGM_ROUTES = new Set(["/", "/gacha"]);

export function BgmController() {
  const pathname = usePathname();
  const isBgmRoute = BGM_ROUTES.has(pathname);

  useEffect(() => {
    soundManager.syncBgmWithRoute(isBgmRoute);
  }, [isBgmRoute]);

  useEffect(() => {
    const handleFirstInteraction = () => {
      soundManager.unlockAudio();
      if (isBgmRoute) {
        soundManager.syncBgmWithRoute(true);
      }
    };

    window.addEventListener("pointerdown", handleFirstInteraction, {
      passive: true,
    });
    window.addEventListener("keydown", handleFirstInteraction, {
      passive: true,
    });

    return () => {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
    };
  }, [isBgmRoute]);

  return null;
}
