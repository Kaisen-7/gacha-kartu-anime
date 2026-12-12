import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AnimeCard Gacha",
    short_name: "AnimeGacha",
    description:
      "Website gacha kartu anime dengan RNG server-side, sistem pity 50/50, animasi summon, dan kartu holografik 3D.",
    start_url: "/gacha",
    display: "standalone",
    theme_color: "#020617",
    background_color: "#020617",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
