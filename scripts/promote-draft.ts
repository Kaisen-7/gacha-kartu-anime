#!/usr/bin/env node
/**
 * Pipeline Promosi Draf Kandidat Roster AniList ke prisma/seed.ts (Fase 6).
 *
 * Penggunaan:
 *   node scripts/promote-draft.ts --draft scripts/drafts/anilist-<slug>.json
 *   node scripts/promote-draft.ts --draft scripts/drafts/anilist-<slug>.json --dry-run
 *   node scripts/promote-draft.ts --draft scripts/drafts/anilist-<slug>.json --apply
 *
 * ATURAN KERAS:
 * - Mode default adalah --dry-run (read-only, tidak menulis file apa pun).
 * - Mode --apply HANYA berjalan bila 100% validasi lulus untuk seluruh kandidat terpilih.
 * - Saat --apply: membuat backup prisma/seed.ts.bak sebelum menyisipkan SeedCard secara aditif.
 * - Tidak pernah mengubah skema database atau menjalankan seed otomatis.
 */

import fs from "node:fs";
import path from "node:path";

type CardRarity = "UR" | "SSR" | "SR" | "R";

const VALID_RARITIES: ReadonlySet<string> = new Set(["UR", "SSR", "SR", "R"]);
const MIN_JPEG_BYTES = 50 * 1024; // 50 KB
const MAX_JPEG_BYTES = 1536 * 1024; // 1,5 MB (1.572.864 byte)

const REQUIRED_CHECKLIST_ITEMS: ReadonlyArray<{
  key: string;
  label: string;
}> = [
  {
    key: "sfwAndFullyClothed",
    label: "SFW, tidak eksplisit/suggestif, dan berpakaian lengkap",
  },
  {
    key: "noMinorException",
    label:
      "Bukan karakter di bawah umur dalam pakaian renang/dalam/pose suggestif",
  },
  {
    key: "characterHeightAtLeast60Pct",
    label: "Proporsi karakter minimal 60% tinggi frame",
  },
  {
    key: "identityVerified",
    label: "Identitas karakter sesuai nama dan seri",
  },
  {
    key: "noLargeWatermark",
    label: "Tanpa watermark besar atau artefak parah",
  },
  {
    key: "qualityMatchesRarity",
    label: "Kualitas ilustrasi sesuai rarity",
  },
  {
    key: "notAiGenerated",
    label: "Bukan gambar buatan AI (sumber asli terverifikasi)",
  },
  {
    key: "validJpeg50KbTo1_5Mb",
    label: "Format JPEG valid dengan ukuran 50 KB–1,5 MB",
  },
  {
    key: "recordedInAssetsMd",
    label: "Sumber dan hak cipta tercatat di assets-downloads/ASSETS.md",
  },
];

interface CliOptions {
  draftPath: string;
  apply: boolean;
}

interface RawDraftCandidate {
  approved?: unknown;
  proposedId?: unknown;
  name?: unknown;
  series?: unknown;
  proposedRarity?: unknown;
  imageFile?: unknown;
  imageUrl?: unknown;
  description?: unknown;
  isLimited?: unknown;
  exclusiveToBannerIds?: unknown;
  masterAuditChecklist?: unknown;
}

interface RawDraftFile {
  resolvedTitle?: unknown;
  seriesQuery?: unknown;
  candidates?: unknown;
}

interface ValidatedSeedEntry {
  id: string;
  name: string;
  series: string;
  rarity: CardRarity;
  imageFileName: string;
  imageUrl: string;
  imageBytes: number;
  description: string;
  isLimited: boolean;
  exclusiveToBannerIds?: string[];
}

interface CandidateValidationResult {
  index: number;
  label: string;
  errors: string[];
  entry?: ValidatedSeedEntry;
}

function printUsage(): void {
  console.log(`Penggunaan:
  node scripts/promote-draft.ts --draft <path-draf.json> [--dry-run | --apply]

Opsi:
  --draft <path>   Path ke file draf JSON hasil scripts/import-anilist.ts (wajib)
  --dry-run        Mode simulasi read-only tanpa mengubah file apa pun (default)
  --apply          Terapkan promosi ke prisma/seed.ts bila SEMUA validasi lulus
                   (otomatis membuat backup prisma/seed.ts.bak terlebih dahulu)
  --help, -h       Tampilkan bantuan ini`);
}

function parseCliArgs(argv: string[]): CliOptions {
  let draftPath = "";
  let apply = false;
  let explicitDryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      printUsage();
      process.exit(0);
    } else if (arg === "--draft" && argv[i + 1]) {
      draftPath = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith("--draft=")) {
      draftPath = arg.slice("--draft=".length).trim();
    } else if (arg === "--apply") {
      apply = true;
    } else if (arg === "--dry-run") {
      explicitDryRun = true;
    } else {
      console.error(`[ERROR] Argumen tidak dikenal: ${arg}`);
      printUsage();
      process.exit(1);
    }
  }

  if (apply && explicitDryRun) {
    console.error(
      "[ERROR] Flag --apply dan --dry-run tidak boleh digunakan bersamaan."
    );
    process.exit(1);
  }

  if (!draftPath) {
    console.error("[ERROR] Parameter --draft <path-draf.json> wajib diisi.");
    printUsage();
    process.exit(1);
  }

  return { draftPath, apply };
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB (${bytes.toLocaleString("en-US")} B)`;
  }
  return `${(bytes / 1024).toFixed(1)} KB (${bytes.toLocaleString("en-US")} B)`;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resolveCandidateImageFileName(
  candidate: RawDraftCandidate,
  proposedId: string
): { fileName?: string; error?: string } {
  let rawName = "";

  if (typeof candidate.imageFile === "string" && candidate.imageFile.trim()) {
    rawName = candidate.imageFile.trim();
  } else if (
    typeof candidate.imageUrl === "string" &&
    candidate.imageUrl.trim()
  ) {
    rawName = candidate.imageUrl.trim();
  } else if (proposedId) {
    const stem = proposedId.replace(/^card-/i, "");
    rawName = `${stem}.jpg`;
  }

  if (!rawName) {
    return {
      error: "Nama file gambar tujuan tidak dapat ditentukan (proposedId kosong).",
    };
  }

  // Izinkan format "/cards/foo.jpg", "public/cards/foo.jpg", atau "foo.jpg"
  const normalized = rawName
    .replace(/^\/?public\/cards\//, "")
    .replace(/^\/cards\//, "");

  if (
    normalized.includes("/") ||
    normalized.includes("\\") ||
    normalized.includes("..")
  ) {
    return {
      error: `Nama file gambar "${rawName}" tidak valid (harus berada langsung di public/cards/).`,
    };
  }

  if (!/^[a-z0-9][a-z0-9._-]*\.(jpg|jpeg)$/i.test(normalized)) {
    return {
      error: `Nama file gambar "${normalized}" harus berakhiran .jpg/.jpeg dengan karakter nama file yang aman.`,
    };
  }

  return { fileName: normalized };
}

function isValidJpegHeader(filePath: string): boolean {
  const fd = fs.openSync(filePath, "r");
  try {
    const header = Buffer.alloc(3);
    const bytesRead = fs.readSync(fd, header, 0, 3, 0);
    return (
      bytesRead === 3 &&
      header[0] === 0xff &&
      header[1] === 0xd8 &&
      header[2] === 0xff
    );
  } finally {
    fs.closeSync(fd);
  }
}

function locateSeedCardsRange(seedContent: string): {
  startIdx: number;
  endBracketIdx: number;
  arrayBody: string;
} {
  const declMatch = /const\s+SEED_CARDS\s*:\s*SeedCard\[\]\s*=\s*\[/.exec(
    seedContent
  );
  if (!declMatch || declMatch.index === undefined) {
    throw new Error(
      "Deklarasi `const SEED_CARDS: SeedCard[] = [` tidak ditemukan di prisma/seed.ts."
    );
  }

  const startIdx = declMatch.index + declMatch[0].length;
  const afterStart = seedContent.slice(startIdx);
  const closingMatch = /\r?\n\];/.exec(afterStart);
  if (!closingMatch || closingMatch.index === undefined) {
    throw new Error(
      "Penutup array `];` untuk SEED_CARDS tidak ditemukan di prisma/seed.ts."
    );
  }

  const endBracketIdx = startIdx + closingMatch.index;
  const arrayBody = seedContent.slice(startIdx, endBracketIdx);

  return { startIdx, endBracketIdx, arrayBody };
}

function extractExistingCardIds(seedContent: string): Set<string> {
  const { arrayBody } = locateSeedCardsRange(seedContent);
  const existingIds = new Set<string>();
  const idMatches = arrayBody.matchAll(/\bid:\s*"([^"]+)"/g);
  for (const match of idMatches) {
    if (match[1]) {
      existingIds.add(match[1].trim());
    }
  }
  return existingIds;
}

function isRecordedInAssetsMd(assetsMdContent: string, fileName: string): boolean {
  const escaped = escapeRegExp(fileName);
  const pattern = new RegExp(
    `(?:public/cards/${escaped}|\\\`${escaped}\\\`)(?![A-Za-z0-9._-])`
  );
  return pattern.test(assetsMdContent);
}

function validateCandidate(params: {
  candidate: RawDraftCandidate;
  index: number;
  repoRoot: string;
  existingSeedIds: Set<string>;
  batchSeenIds: Set<string>;
  assetsMdContent: string;
}): CandidateValidationResult {
  const {
    candidate,
    index,
    repoRoot,
    existingSeedIds,
    batchSeenIds,
    assetsMdContent,
  } = params;

  const errors: string[] = [];

  const proposedId =
    typeof candidate.proposedId === "string" ? candidate.proposedId.trim() : "";
  const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
  const series =
    typeof candidate.series === "string" ? candidate.series.trim() : "";
  const rarityRaw =
    typeof candidate.proposedRarity === "string"
      ? candidate.proposedRarity.trim().toUpperCase()
      : "";

  const label = `#${index + 1} ${proposedId || "(tanpa ID)"}${name ? ` — ${name}` : ""}`;

  if (!proposedId) {
    errors.push("Field `proposedId` kosong atau bukan string.");
  } else if (!/^[a-z0-9][a-z0-9-]*$/.test(proposedId)) {
    errors.push(
      `Field \`proposedId\` ("${proposedId}") harus berupa slug huruf kecil/angka/tanda hubung (mis. "card-kaguya-ur").`
    );
  } else {
    if (existingSeedIds.has(proposedId)) {
      errors.push(
        `ID kartu "${proposedId}" sudah terdaftar di prisma/seed.ts (duplikat).`
      );
    }
    if (batchSeenIds.has(proposedId)) {
      errors.push(
        `ID kartu "${proposedId}" duplikat di dalam file draf yang sama.`
      );
    }
    batchSeenIds.add(proposedId);
  }

  if (!name) {
    errors.push("Field `name` kosong atau bukan string.");
  }

  if (!series) {
    errors.push("Field `series` kosong atau bukan string.");
  }

  if (!VALID_RARITIES.has(rarityRaw)) {
    errors.push(
      `Field \`proposedRarity\` ("${rarityRaw || "-"}") tidak valid (harus UR, SSR, SR, atau R).`
    );
  }

  // 1. Validasi Checklist Audit Master
  if (
    !candidate.masterAuditChecklist ||
    typeof candidate.masterAuditChecklist !== "object" ||
    Array.isArray(candidate.masterAuditChecklist)
  ) {
    errors.push("Objek `masterAuditChecklist` tidak ditemukan atau tidak valid.");
  } else {
    const checklist = candidate.masterAuditChecklist as Record<string, unknown>;
    const requiredKeys = new Set<string>();

    for (const item of REQUIRED_CHECKLIST_ITEMS) {
      requiredKeys.add(item.key);
      if (checklist[item.key] !== true) {
        const currentVal =
          item.key in checklist ? String(checklist[item.key]) : "tidak ada";
        errors.push(
          `Checklist audit \`${item.key}\` belum true (${currentVal}) — ${item.label}.`
        );
      }
    }

    for (const [key, val] of Object.entries(checklist)) {
      if (!requiredKeys.has(key) && val !== true) {
        errors.push(
          `Checklist audit tambahan \`${key}\` bernilai ${String(val)} (seluruh checklist wajib true).`
        );
      }
    }
  }

  // 2. Validasi file JPEG di public/cards/
  const { fileName, error: fileNameError } = resolveCandidateImageFileName(
    candidate,
    proposedId
  );
  let imageBytes = 0;

  if (fileNameError || !fileName) {
    errors.push(fileNameError ?? "Nama file gambar tidak valid.");
  } else {
    const targetImagePath = path.join(repoRoot, "public", "cards", fileName);
    if (!fs.existsSync(targetImagePath)) {
      errors.push(
        `File gambar tujuan tidak ditemukan: public/cards/${fileName}.`
      );
    } else {
      const stat = fs.statSync(targetImagePath);
      if (!stat.isFile()) {
        errors.push(`Path public/cards/${fileName} bukan file biasa.`);
      } else {
        imageBytes = stat.size;
        if (!isValidJpegHeader(targetImagePath)) {
          errors.push(
            `Header file public/cards/${fileName} bukan JPEG valid (harus diawali FF D8 FF).`
          );
        }
        if (imageBytes < MIN_JPEG_BYTES || imageBytes > MAX_JPEG_BYTES) {
          errors.push(
            `Ukuran file public/cards/${fileName} adalah ${formatBytes(imageBytes)} — wajib berada di rentang 50 KB–1,5 MB.`
          );
        }
      }
    }

    // 3. Validasi pencatatan di assets-downloads/ASSETS.md
    if (!isRecordedInAssetsMd(assetsMdContent, fileName)) {
      errors.push(
        `Nama file \`public/cards/${fileName}\` belum tercatat di assets-downloads/ASSETS.md.`
      );
    }
  }

  // 4. Validasi field opsional SeedCard
  const isLimited =
    typeof candidate.isLimited === "boolean" ? candidate.isLimited : false;
  let exclusiveToBannerIds: string[] | undefined;

  if (candidate.exclusiveToBannerIds !== undefined) {
    if (
      !Array.isArray(candidate.exclusiveToBannerIds) ||
      !candidate.exclusiveToBannerIds.every(
        (id) => typeof id === "string" && id.trim().length > 0
      )
    ) {
      errors.push(
        "Field `exclusiveToBannerIds` harus berupa array string banner ID yang tidak kosong."
      );
    } else if (candidate.exclusiveToBannerIds.length > 0) {
      exclusiveToBannerIds = candidate.exclusiveToBannerIds.map((id) =>
        id.trim()
      );
    }
  }

  if (errors.length > 0 || !fileName) {
    return { index, label, errors };
  }

  const description =
    typeof candidate.description === "string" && candidate.description.trim()
      ? candidate.description.trim()
      : `Karakter ${name} dari seri ${series}.`;

  return {
    index,
    label,
    errors: [],
    entry: {
      id: proposedId,
      name,
      series,
      rarity: rarityRaw as CardRarity,
      imageFileName: fileName,
      imageUrl: `/cards/${fileName}`,
      imageBytes,
      description,
      isLimited,
      exclusiveToBannerIds,
    },
  };
}

function formatSeedCardBlock(
  entries: ValidatedSeedEntry[],
  seriesTitle: string
): string {
  const dateWib = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const lines: string[] = [
    "",
    `  // === PROMOSI DRAF ANILIST: ${seriesTitle} (${dateWib}) ===`,
  ];

  for (const entry of entries) {
    lines.push("  {");
    lines.push(`    id: ${JSON.stringify(entry.id)},`);
    lines.push(`    name: ${JSON.stringify(entry.name)},`);
    lines.push(`    series: ${JSON.stringify(entry.series)},`);
    lines.push(`    rarity: Rarity.${entry.rarity},`);
    lines.push(`    imageUrl: ${JSON.stringify(entry.imageUrl)},`);
    lines.push(`    description: ${JSON.stringify(entry.description)},`);
    lines.push(`    isLimited: ${entry.isLimited ? "true" : "false"},`);
    if (entry.exclusiveToBannerIds && entry.exclusiveToBannerIds.length > 0) {
      lines.push(
        `    exclusiveToBannerIds: ${JSON.stringify(entry.exclusiveToBannerIds)},`
      );
    }
    lines.push("  },");
  }

  return lines.join("\n");
}

function insertEntriesIntoSeed(
  seedContent: string,
  entries: ValidatedSeedEntry[],
  seriesTitle: string
): string {
  const { endBracketIdx } = locateSeedCardsRange(seedContent);
  const beforeClose = seedContent.slice(0, endBracketIdx);
  const afterClose = seedContent.slice(endBracketIdx);

  const trimmedBefore = beforeClose.trimEnd();
  const needsComma =
    trimmedBefore.length > 0 &&
    !trimmedBefore.endsWith(",") &&
    !trimmedBefore.endsWith("[");

  const prefix = needsComma ? `${trimmedBefore},` : beforeClose;
  const block = formatSeedCardBlock(entries, seriesTitle);

  return `${prefix}\n${block}${afterClose}`;
}

function main(): void {
  const { draftPath, apply } = parseCliArgs(process.argv.slice(2));
  const repoRoot = process.cwd();
  const resolvedDraftPath = path.resolve(repoRoot, draftPath);
  const seedPath = path.join(repoRoot, "prisma", "seed.ts");
  const assetsMdPath = path.join(repoRoot, "assets-downloads", "ASSETS.md");

  const modeLabel = apply ? "APPLY" : "DRY-RUN (read-only)";
  console.log(`=== Promosi Draf AniList [${modeLabel}] ===`);
  console.log(`Draf : ${path.relative(repoRoot, resolvedDraftPath)}`);

  if (!fs.existsSync(resolvedDraftPath)) {
    console.error(
      `[ERROR] File draf tidak ditemukan: ${resolvedDraftPath}`
    );
    process.exit(1);
  }

  if (!fs.existsSync(seedPath)) {
    console.error(`[ERROR] File seed tidak ditemukan: ${seedPath}`);
    process.exit(1);
  }

  if (!fs.existsSync(assetsMdPath)) {
    console.error(
      `[ERROR] File pencatatan aset tidak ditemukan: ${assetsMdPath}`
    );
    process.exit(1);
  }

  let parsedDraft: RawDraftFile;
  try {
    const rawJson = fs.readFileSync(resolvedDraftPath, "utf8");
    parsedDraft = JSON.parse(rawJson) as RawDraftFile;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[ERROR] Gagal mem-parsing JSON draf: ${msg}`);
    process.exit(1);
  }

  if (!Array.isArray(parsedDraft.candidates) || parsedDraft.candidates.length === 0) {
    console.error(
      "[ERROR] File draf tidak memiliki array `candidates` yang berisi kandidat."
    );
    process.exit(1);
  }

  const allCandidates = parsedDraft.candidates as RawDraftCandidate[];
  const hasExplicitApprovalField = allCandidates.some(
    (c) => c && typeof c === "object" && "approved" in c
  );

  const selectedCandidates: Array<{
    candidate: RawDraftCandidate;
    index: number;
  }> = [];

  allCandidates.forEach((candidate, index) => {
    if (hasExplicitApprovalField) {
      if (candidate?.approved === true) {
        selectedCandidates.push({ candidate, index });
      }
    } else {
      selectedCandidates.push({ candidate, index });
    }
  });

  if (hasExplicitApprovalField) {
    const skippedCount = allCandidates.length - selectedCandidates.length;
    console.log(
      `Seleksi: ${selectedCandidates.length} kandidat disetujui (\`approved: true\`), ${skippedCount} dilewati.`
    );
    if (selectedCandidates.length === 0) {
      console.error(
        "[GAGAL] Tidak ada kandidat dengan `approved: true` untuk dipromosikan."
      );
      process.exit(1);
    }
  } else {
    console.log(
      `Seleksi: semua ${selectedCandidates.length} kandidat diperiksa (tidak ada flag \`approved\` eksplisit).`
    );
  }

  const seedContent = fs.readFileSync(seedPath, "utf8");
  const assetsMdContent = fs.readFileSync(assetsMdPath, "utf8");
  const existingSeedIds = extractExistingCardIds(seedContent);
  const batchSeenIds = new Set<string>();

  const results = selectedCandidates.map(({ candidate, index }) =>
    validateCandidate({
      candidate,
      index,
      repoRoot,
      existingSeedIds,
      batchSeenIds,
      assetsMdContent,
    })
  );

  const passed = results.filter((r) => r.errors.length === 0 && r.entry);
  const failed = results.filter((r) => r.errors.length > 0);

  console.log("");
  for (const res of results) {
    if (res.errors.length === 0 && res.entry) {
      console.log(
        `[LOLOS] ${res.label} (${res.entry.rarity}, ${res.entry.imageUrl}, ${formatBytes(res.entry.imageBytes)})`
      );
    } else {
      console.error(`[GAGAL] ${res.label}`);
      for (const err of res.errors) {
        console.error(`        - ${err}`);
      }
    }
  }

  console.log("");
  console.log(
    `Ringkasan validasi: ${passed.length} lolos, ${failed.length} gagal dari ${results.length} kandidat.`
  );

  if (failed.length > 0 || passed.length === 0) {
    console.error(
      "[DITOLAK] Promosi dibatalkan karena masih ada validasi yang gagal. Tidak ada file yang diubah."
    );
    process.exit(1);
  }

  const validatedEntries = passed
    .map((r) => r.entry)
    .filter((e): e is ValidatedSeedEntry => e !== undefined);

  const seriesTitle =
    (typeof parsedDraft.resolvedTitle === "string" &&
      parsedDraft.resolvedTitle.trim()) ||
    (typeof parsedDraft.seriesQuery === "string" &&
      parsedDraft.seriesQuery.trim()) ||
    validatedEntries[0].series;

  if (!apply) {
    console.log(
      `[DRY-RUN OK] Seluruh ${validatedEntries.length} kandidat lolos validasi. Tidak ada file yang ditulis.`
    );
    console.log(
      `Jalankan ulang dengan --apply untuk membuat backup prisma/seed.ts.bak dan menyisipkan entri SeedCard.`
    );
    return;
  }

  const backupPath = `${seedPath}.bak`;
  fs.copyFileSync(seedPath, backupPath);
  const updatedSeedContent = insertEntriesIntoSeed(
    seedContent,
    validatedEntries,
    seriesTitle
  );
  fs.writeFileSync(seedPath, updatedSeedContent, "utf8");

  console.log(
    `[APPLY OK] Backup dibuat di ${path.relative(repoRoot, backupPath)}.`
  );
  console.log(
    `[APPLY OK] ${validatedEntries.length} entri SeedCard ditambahkan secara aditif ke ${path.relative(repoRoot, seedPath)}.`
  );
  console.log(
    "Langkah berikutnya: jalankan `npx tsc --noEmit` lalu `npx prisma db seed` (pastikan backup DB terlebih dahulu bila menargetkan produksi)."
  );
}

main();
