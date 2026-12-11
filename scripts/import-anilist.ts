#!/usr/bin/env node
/**
 * Importer Manual Draf Kandidat Roster dari AniList GraphQL API (F6).
 *
 * Penggunaan:
 *   node scripts/import-anilist.ts --series "Kaguya-sama: Love Is War" --limit 6
 *
 * ATURAN KERAS:
 * - HANYA menulis draf ke scripts/drafts/anilist-<slug>.json dan .md.
 * - TIDAK PERNAH menulis ke database Neon, prisma/seed.ts, atau public/cards/.
 * - Setiap gambar kandidat WAJIB diaudit & disetujui Master sebelum promosi ke seed.
 */

import fs from "node:fs";
import path from "node:path";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const MIN_REQUEST_DELAY_MS = 1000;

interface CliOptions {
  series: string;
  limit: number;
}

interface AniListCharacterNode {
  id: number;
  name: {
    full: string | null;
    native?: string | null;
  };
  image: {
    large: string | null;
  };
  siteUrl: string | null;
  favourites: number | null;
}

interface AniListCharacterEdge {
  role: string | null;
  node: AniListCharacterNode;
}

interface AniListMedia {
  id: number;
  siteUrl: string | null;
  title: {
    english: string | null;
    romaji: string | null;
    native: string | null;
  };
  characters: {
    pageInfo: {
      hasNextPage: boolean;
      currentPage: number;
    };
    edges: AniListCharacterEdge[];
  };
}

interface DraftCandidate {
  proposedId: string;
  anilistCharacterId: number;
  name: string;
  series: string;
  proposedRarity: "UR" | "SSR" | "SR" | "R";
  role: string;
  favourites: number;
  candidateImageUrl: string | null;
  sourceUrl: string | null;
  duplicateStatus: {
    seriesExistsInSeed: boolean;
    characterExistsInSeed: boolean;
  };
  copyrightNote: string;
  masterAuditChecklist: {
    sfwAndFullyClothed: boolean;
    noMinorException: boolean;
    characterHeightAtLeast60Pct: boolean;
    identityVerified: boolean;
    noLargeWatermark: boolean;
    qualityMatchesRarity: boolean;
    validJpeg50KbTo1_5Mb: boolean;
    recordedInAssetsMd: boolean;
  };
}

function parseCliArgs(argv: string[]): CliOptions {
  let series = "";
  let limit = 8;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--series" && argv[i + 1]) {
      series = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith("--series=")) {
      series = arg.slice("--series=".length).trim();
    } else if (arg === "--limit" && argv[i + 1]) {
      const parsed = Number.parseInt(argv[i + 1], 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        limit = Math.min(parsed, 25);
      }
      i += 1;
    } else if (arg.startsWith("--limit=")) {
      const parsed = Number.parseInt(arg.slice("--limit=".length), 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        limit = Math.min(parsed, 25);
      }
    }
  }

  if (!series) {
    console.error(
      'Penggunaan: node scripts/import-anilist.ts --series "<Judul Anime>" [--limit 8]'
    );
    process.exit(1);
  }

  return { series, limit };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function suggestRarity(
  rankIndex: number,
  role: string,
  favourites: number
): "UR" | "SSR" | "SR" | "R" {
  if (rankIndex === 0 && (role === "MAIN" || favourites >= 5000)) return "UR";
  if (rankIndex <= 2 && (role === "MAIN" || favourites >= 2000)) return "SSR";
  if (rankIndex <= 4) return "SR";
  return "R";
}

function loadSeedReference(repoRoot: string): {
  existingNames: Set<string>;
  existingSeries: Set<string>;
} {
  const seedPath = path.join(repoRoot, "prisma", "seed.ts");
  const existingNames = new Set<string>();
  const existingSeries = new Set<string>();

  if (!fs.existsSync(seedPath)) {
    return { existingNames, existingSeries };
  }

  const content = fs.readFileSync(seedPath, "utf8");
  const nameMatches = content.matchAll(/\bname:\s*"([^"]+)"/g);
  for (const m of nameMatches) {
    if (m[1]) existingNames.add(m[1].trim().toLowerCase());
  }

  const seriesMatches = content.matchAll(/\bseries:\s*"([^"]+)"/g);
  for (const m of seriesMatches) {
    if (m[1]) existingSeries.add(m[1].trim().toLowerCase());
  }

  return { existingNames, existingSeries };
}

const ANILIST_QUERY = `
query SearchAnimeCharacters($search: String!, $page: Int!, $perPage: Int!) {
  Media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
    id
    siteUrl
    title {
      english
      romaji
      native
    }
    characters(page: $page, perPage: $perPage, sort: [ROLE, FAVOURITES_DESC]) {
      pageInfo {
        hasNextPage
        currentPage
      }
      edges {
        role
        node {
          id
          name {
            full
            native
          }
          image {
            large
          }
          siteUrl
          favourites
        }
      }
    }
  }
}
`;

async function queryAniListPage(
  search: string,
  page: number,
  perPage: number
): Promise<{
  media: AniListMedia;
  rateLimitRemaining: string | null;
}> {
  const res = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "AnimeCardGacha-DraftImporter/1.0",
    },
    body: JSON.stringify({
      query: ANILIST_QUERY,
      variables: { search, page, perPage },
    }),
  });

  const rateLimitRemaining = res.headers.get("x-ratelimit-remaining");
  const retryAfter = res.headers.get("retry-after");

  if (res.status === 429) {
    const waitHint = retryAfter
      ? `Silakan coba lagi setelah ${retryAfter} detik.`
      : "Silakan tunggu 1 menit sebelum menjalankan ulang.";
    throw new Error(
      `Terkena rate limit AniList (HTTP 429). ${waitHint} Tidak ada file yang diubah.`
    );
  }

  if (res.status === 403) {
    throw new Error(
      "Permintaan ke AniList diblokir (HTTP 403 / Cloudflare WAF dari jaringan ini). Jalankan skrip dari koneksi lokal/residensial. Tidak ada file yang diubah."
    );
  }

  if (!res.ok) {
    throw new Error(`Permintaan AniList gagal dengan status HTTP ${res.status}.`);
  }

  const json = (await res.json()) as {
    data?: { Media?: AniListMedia | null };
    errors?: Array<{ message: string }>;
  };

  if (json.errors && json.errors.length > 0) {
    throw new Error(
      `AniList GraphQL error: ${json.errors.map((e) => e.message).join("; ")}`
    );
  }

  const media = json.data?.Media;
  if (!media) {
    throw new Error(`Anime "${search}" tidak ditemukan di AniList.`);
  }

  return { media, rateLimitRemaining };
}

function escapeMd(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function buildMarkdownReport(params: {
  seriesQuery: string;
  resolvedTitle: string;
  mediaSiteUrl: string | null;
  generatedAtIso: string;
  candidates: DraftCandidate[];
}): string {
  const lines: string[] = [
    `# Draf Kandidat Roster AniList — ${params.resolvedTitle}`,
    "",
    `- **Query Seri:** ${params.seriesQuery}`,
    `- **Sumber AniList:** ${params.mediaSiteUrl ?? "https://anilist.co"}`,
    `- **Dibuat pada:** ${params.generatedAtIso}`,
    `- **Status:** DRAF LOKAL SAJA (belum masuk DB, belum masuk \`prisma/seed.ts\`, belum ada file di \`public/cards/\`)`,
    "",
    "## Daftar Kandidat Karakter",
    "",
    "| # | Usulan ID | Nama Karakter | Seri | Usulan Rarity | Role | Favs | Duplikasi Seed | URL Gambar Kandidat | Sumber AniList | Checklist Audit Gambar Master |",
    "| - | --------- | ------------- | ---- | ------------- | ---- | ---- | -------------- | ------------------- | -------------- | ----------------------------- |",
  ];

  params.candidates.forEach((c, idx) => {
    const dupLabel = c.duplicateStatus.characterExistsInSeed
      ? "Karakter sudah ada"
      : c.duplicateStatus.seriesExistsInSeed
        ? "Seri sudah ada (karakter baru)"
        : "Baru";
    const imgLink = c.candidateImageUrl
      ? `[Gambar](${c.candidateImageUrl})`
      : "-";
    const srcLink = c.sourceUrl ? `[AniList](${c.sourceUrl})` : "-";
    const checklist =
      "[ ] SFW & pakaian lengkap · [ ] Karakter >=60% · [ ] Identitas valid · [ ] Tanpa watermark · [ ] JPEG 50KB-1.5MB · [ ] Dicatat di ASSETS.md";

    lines.push(
      `| ${idx + 1} | \`${escapeMd(c.proposedId)}\` | ${escapeMd(c.name)} | ${escapeMd(c.series)} | **${c.proposedRarity}** | ${escapeMd(c.role)} | ${c.favourites} | ${dupLabel} | ${imgLink} | ${srcLink} | ${checklist} |`
    );
  });

  lines.push(
    "",
    "## Catatan Hak Cipta & Kurasi Master",
    "- Seluruh metadata & URL pratinjau diambil dari API publik AniList hanya sebagai referensi draf.",
    "- Karakter, nama, dan karya seni merupakan hak cipta pemegang lisensi masing-masing.",
    "- Sebelum kandidat dipromosikan ke `prisma/seed.ts` dan `public/cards/`, Master wajib meninjau & menyetujui setiap gambar sesuai aturan di `scripts/drafts/README.md` serta mencatat sumbernya di `assets-downloads/ASSETS.md`.",
    ""
  );

  return lines.join("\n");
}

async function main() {
  const { series, limit } = parseCliArgs(process.argv.slice(2));
  const repoRoot = process.cwd();
  const { existingNames, existingSeries } = loadSeedReference(repoRoot);

  const collectedEdges: AniListCharacterEdge[] = [];
  let mediaMeta: AniListMedia | null = null;
  let page = 1;
  const perPage = Math.min(limit, 25);

  while (collectedEdges.length < limit) {
    if (page > 1) {
      await sleep(MIN_REQUEST_DELAY_MS);
    }

    const { media, rateLimitRemaining } = await queryAniListPage(
      series,
      page,
      perPage
    );
    mediaMeta = media;

    for (const edge of media.characters.edges) {
      if (collectedEdges.length >= limit) break;
      if (edge.node?.name?.full) {
        collectedEdges.push(edge);
      }
    }

    if (rateLimitRemaining !== null && Number.parseInt(rateLimitRemaining, 10) <= 5) {
      console.warn(
        `[Peringatan] Sisa kuota rate limit AniList rendah (${rateLimitRemaining}). Menghentikan paginasi lebih awal.`
      );
      break;
    }

    if (!media.characters.pageInfo.hasNextPage) {
      break;
    }
    page += 1;
  }

  if (!mediaMeta) {
    throw new Error(`Tidak ada data media yang diterima untuk "${series}".`);
  }

  const resolvedTitle =
    mediaMeta.title.english?.trim() ||
    mediaMeta.title.romaji?.trim() ||
    series;
  const seriesSlug = slugify(series || resolvedTitle);
  const seriesExistsInSeed =
    existingSeries.has(series.toLowerCase()) ||
    existingSeries.has(resolvedTitle.toLowerCase());

  const candidates: DraftCandidate[] = collectedEdges.map((edge, idx) => {
    const fullName = edge.node.name.full?.trim() || `Character ${edge.node.id}`;
    const role = edge.role ?? "SUPPORTING";
    const favourites = edge.node.favourites ?? 0;
    const proposedRarity = suggestRarity(idx, role, favourites);
    const charSlug = slugify(fullName);
    const proposedId = `card-${charSlug}-${proposedRarity.toLowerCase()}`;

    return {
      proposedId,
      anilistCharacterId: edge.node.id,
      name: fullName,
      series: resolvedTitle,
      proposedRarity,
      role,
      favourites,
      candidateImageUrl: edge.node.image?.large ?? null,
      sourceUrl: edge.node.siteUrl ?? null,
      duplicateStatus: {
        seriesExistsInSeed,
        characterExistsInSeed: existingNames.has(fullName.toLowerCase()),
      },
      copyrightNote:
        "Metadata referensi dari AniList API. Hak cipta karakter & artwork milik pemegang lisensi asli; wajib audit kelayakan Master sebelum digunakan.",
      masterAuditChecklist: {
        sfwAndFullyClothed: false,
        noMinorException: false,
        characterHeightAtLeast60Pct: false,
        identityVerified: false,
        noLargeWatermark: false,
        qualityMatchesRarity: false,
        validJpeg50KbTo1_5Mb: false,
        recordedInAssetsMd: false,
      },
    };
  });

  const draftsDir = path.join(repoRoot, "scripts", "drafts");
  fs.mkdirSync(draftsDir, { recursive: true });

  const generatedAtIso = new Date().toISOString();
  const jsonPath = path.join(draftsDir, `anilist-${seriesSlug}.json`);
  const mdPath = path.join(draftsDir, `anilist-${seriesSlug}.md`);

  const jsonPayload = {
    generatedAt: generatedAtIso,
    source: "AniList GraphQL API (https://graphql.anilist.co)",
    draftOnly: true,
    seriesQuery: series,
    resolvedTitle,
    anilistMediaId: mediaMeta.id,
    anilistMediaUrl: mediaMeta.siteUrl,
    totalCandidates: candidates.length,
    candidates,
  };

  fs.writeFileSync(jsonPath, `${JSON.stringify(jsonPayload, null, 2)}\n`, "utf8");
  fs.writeFileSync(
    mdPath,
    buildMarkdownReport({
      seriesQuery: series,
      resolvedTitle,
      mediaSiteUrl: mediaMeta.siteUrl,
      generatedAtIso,
      candidates,
    }),
    "utf8"
  );

  console.log(
    `[OK] Draf "${resolvedTitle}" (${candidates.length} kandidat) ditulis ke:\n  - ${path.relative(repoRoot, jsonPath)}\n  - ${path.relative(repoRoot, mdPath)}`
  );
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[ERROR] ${message}`);
  process.exit(1);
});
