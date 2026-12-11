import type { RarityValue } from "./gacha-rates";

export interface PullImageCardInput {
  name: string;
  series: string;
  rarity: RarityValue;
  imageUrl: string;
  isNew?: boolean;
  isRateUp?: boolean;
}

export interface GeneratePullImageOptions {
  cards: PullImageCardInput[];
  bannerTitle?: string;
  pulledAtIso?: string;
}

const RARITY_PALETTE: Record<
  RarityValue,
  { border: string; borderEnd?: string; badgeBg: string; badgeText: string; glow: string }
> = {
  R: {
    border: "#38bdf8",
    badgeBg: "#0284c7",
    badgeText: "#f8fafc",
    glow: "rgba(56, 189, 248, 0.35)",
  },
  SR: {
    border: "#c084fc",
    badgeBg: "#7e22ce",
    badgeText: "#faf5ff",
    glow: "rgba(192, 132, 252, 0.45)",
  },
  SSR: {
    border: "#fbbf24",
    borderEnd: "#f97316",
    badgeBg: "#d97706",
    badgeText: "#fffbeb",
    glow: "rgba(251, 191, 36, 0.55)",
  },
  UR: {
    border: "#fb7185",
    borderEnd: "#38bdf8",
    badgeBg: "#e11d48",
    badgeText: "#ffffff",
    glow: "rgba(251, 113, 133, 0.65)",
  },
};

export function formatWibDateTimeLabel(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(safeDate);
  return `${formatted.replace(/\./g, ":")} WIB`;
}

function formatWibFilenameStamp(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(safeDate);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}${get("month")}${get("day")}-${get("hour")}${get("minute")}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverTopImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const targetRatio = dw / dh;
  const imgRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (imgRatio > targetRatio) {
    // Wider than target: center horizontally
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    // Taller than target: anchor near top (center-top crop) to protect face
    sh = iw / targetRatio;
    sy = Math.min(ih - sh, Math.max(0, (ih - sh) * 0.12));
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawCardTile(
  ctx: CanvasRenderingContext2D,
  card: PullImageCardInput,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  isSingle: boolean
) {
  const palette = RARITY_PALETTE[card.rarity];
  const radius = isSingle ? 24 : 16;

  ctx.save();

  // Outer glow for SSR / UR
  if (card.rarity === "UR" || card.rarity === "SSR") {
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = isSingle ? 32 : 18;
  }

  // Card base clip
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  if (img) {
    drawCoverTopImage(ctx, img, x, y, w, h);
  } else {
    // Elegant fallback when image fails to load
    const fallbackGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    fallbackGrad.addColorStop(0, "#1e293b");
    fallbackGrad.addColorStop(1, "#020617");
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
    ctx.font = `700 ${isSingle ? 26 : 16}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(card.rarity, x + w / 2, y + h * 0.44);
    ctx.textAlign = "left";
  }

  // Bottom gradient scrim for readable text
  const scrimH = Math.round(h * 0.38);
  const scrimGrad = ctx.createLinearGradient(x, y + h - scrimH, x, y + h);
  scrimGrad.addColorStop(0, "rgba(2, 6, 23, 0)");
  scrimGrad.addColorStop(0.5, "rgba(2, 6, 23, 0.78)");
  scrimGrad.addColorStop(1, "rgba(2, 6, 23, 0.96)");
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(x, y + h - scrimH, w, scrimH);

  // Rarity badge (top-left)
  const pad = isSingle ? 18 : 10;
  const badgeH = isSingle ? 36 : 24;
  ctx.font = `800 ${isSingle ? 18 : 12}px system-ui, -apple-system, sans-serif`;
  const rarityTextW = ctx.measureText(card.rarity).width;
  const rarityBadgeW = rarityTextW + (isSingle ? 24 : 16);

  drawRoundedRectPath(ctx, x + pad, y + pad, rarityBadgeW, badgeH, 8);
  if (card.rarity === "UR") {
    const urGrad = ctx.createLinearGradient(
      x + pad,
      y + pad,
      x + pad + rarityBadgeW,
      y + pad + badgeH
    );
    urGrad.addColorStop(0, "#f43f5e");
    urGrad.addColorStop(0.5, "#fbbf24");
    urGrad.addColorStop(1, "#38bdf8");
    ctx.fillStyle = urGrad;
  } else {
    ctx.fillStyle = palette.badgeBg;
  }
  ctx.fill();

  ctx.fillStyle = card.rarity === "UR" ? "#020617" : palette.badgeText;
  ctx.textBaseline = "middle";
  ctx.fillText(
    card.rarity,
    x + pad + (isSingle ? 12 : 8),
    y + pad + badgeH / 2 + 0.5
  );

  // BARU badge (top-right)
  if (card.isNew) {
    const newLabel = "BARU";
    ctx.font = `800 ${isSingle ? 15 : 10}px system-ui, -apple-system, sans-serif`;
    const newW = ctx.measureText(newLabel).width + (isSingle ? 20 : 12);
    drawRoundedRectPath(
      ctx,
      x + w - pad - newW,
      y + pad,
      newW,
      badgeH,
      8
    );
    ctx.fillStyle = "rgba(16, 185, 129, 0.92)";
    ctx.fill();
    ctx.fillStyle = "#022c22";
    ctx.fillText(
      newLabel,
      x + w - pad - newW + (isSingle ? 10 : 6),
      y + pad + badgeH / 2 + 0.5
    );
  }

  // Character name & series at bottom
  const textMaxW = w - pad * 2;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${isSingle ? 28 : 16}px system-ui, -apple-system, sans-serif`;
  const nameLine = truncateText(ctx, card.name, textMaxW);
  ctx.fillText(nameLine, x + pad, y + h - (isSingle ? 46 : 28));

  ctx.fillStyle = "#cbd5e1";
  ctx.font = `500 ${isSingle ? 18 : 12}px system-ui, -apple-system, sans-serif`;
  const seriesLine = truncateText(ctx, card.series, textMaxW);
  ctx.fillText(seriesLine, x + pad, y + h - (isSingle ? 18 : 11));

  ctx.restore();

  // Rarity border stroke
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.lineWidth = isSingle ? 5 : 3;
  if (card.rarity === "UR") {
    const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    borderGrad.addColorStop(0, "#fb7185");
    borderGrad.addColorStop(0.5, "#fcd34d");
    borderGrad.addColorStop(1, "#38bdf8");
    ctx.strokeStyle = borderGrad;
  } else if (palette.borderEnd) {
    const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    borderGrad.addColorStop(0, palette.border);
    borderGrad.addColorStop(1, palette.borderEnd);
    ctx.strokeStyle = borderGrad;
  } else {
    ctx.strokeStyle = palette.border;
  }
  ctx.stroke();

  ctx.restore();
}

export async function renderPullSummaryToBlob(
  options: GeneratePullImageOptions
): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("Canvas rendering hanya tersedia di browser.");
  }

  const cards = options.cards.slice(0, 10);
  const isSingle = cards.length === 1;
  const width = isSingle ? 720 : 1600;
  const height = isSingle ? 1080 : 1060;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Gagal membuat konteks Canvas 2D.");
  }

  // Dark gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#020617");
  bgGrad.addColorStop(0.5, "#0f172a");
  bgGrad.addColorStop(1, "#1e1b4b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow
  const glowGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.12,
    20,
    width * 0.5,
    height * 0.12,
    width * 0.65
  );
  glowGrad.addColorStop(0, "rgba(244, 63, 94, 0.18)");
  glowGrad.addColorStop(0.5, "rgba(99, 102, 241, 0.08)");
  glowGrad.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, width, height);

  // Header branding
  const headerPadX = isSingle ? 40 : 52;
  ctx.fillStyle = "#f8fafc";
  ctx.font = `900 ${isSingle ? 34 : 36}px system-ui, -apple-system, sans-serif`;
  ctx.fillText("AnimeCard Gacha", headerPadX, isSingle ? 64 : 64);

  const wibLabel = formatWibDateTimeLabel(options.pulledAtIso);
  ctx.fillStyle = "#94a3b8";
  ctx.font = `600 ${isSingle ? 18 : 20}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(wibLabel, width - headerPadX, isSingle ? 60 : 60);
  ctx.textAlign = "left";

  const bannerTitle = options.bannerTitle?.trim() || "Hasil Summon";
  ctx.fillStyle = "#fbbf24";
  ctx.font = `700 ${isSingle ? 20 : 22}px system-ui, -apple-system, sans-serif`;
  const bannerMaxW = width - headerPadX * 2;
  ctx.fillText(
    truncateText(ctx, bannerTitle, bannerMaxW),
    headerPadX,
    isSingle ? 102 : 102
  );

  // Divider line
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(headerPadX, 122);
  ctx.lineTo(width - headerPadX, 122);
  ctx.stroke();

  // Load all images concurrently
  const loadedImages = await Promise.all(
    cards.map((card) => loadImageSafe(card.imageUrl))
  );

  if (isSingle && cards[0]) {
    // 1 card portrait centered (2:3 ratio)
    const cardW = 540;
    const cardH = 810;
    const cardX = (width - cardW) / 2;
    const cardY = 152;
    drawCardTile(ctx, cards[0], loadedImages[0] ?? null, cardX, cardY, cardW, cardH, true);
  } else {
    // 2–10 cards in 5x2 landscape grid (2:3 card aspect ratio)
    const cols = 5;
    const rows = cards.length <= 5 ? 1 : 2;
    const gapX = 24;
    const gapY = 24;
    const availW = width - headerPadX * 2;
    const availH = height - 150 - 74;
    const maxCardW = (availW - gapX * (cols - 1)) / cols;
    const maxCardH = (availH - gapY * (rows - 1)) / rows;
    // Enforce 2:3 ratio
    const cardW = Math.floor(Math.min(maxCardW, (maxCardH * 2) / 3));
    const cardH = Math.floor((cardW * 3) / 2);

    const gridW = cols * cardW + (cols - 1) * gapX;
    const gridH = rows * cardH + (rows - 1) * gapY;
    const startX = Math.floor((width - gridW) / 2);
    const startY = Math.floor(148 + (availH - gridH) / 2);

    cards.forEach((card, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);
      drawCardTile(ctx, card, loadedImages[idx] ?? null, x, y, cardW, cardH, false);
    });
  }

  // Footer
  ctx.fillStyle = "#94a3b8";
  ctx.font = `600 ${isSingle ? 16 : 17}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(
    `AnimeCard Gacha · ${cards.length} Kartu Summon · Tanpa Data Pribadi`,
    width / 2,
    height - 28
  );
  ctx.textAlign = "left";

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Gagal mengonversi kanvas ke PNG."));
          return;
        }
        resolve(blob);
      },
      "image/png",
      0.95
    );
  });
}

export async function downloadPullSummaryImage(
  options: GeneratePullImageOptions
): Promise<boolean> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const blob = await renderPullSummaryToBlob(options);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `animecard-gacha-pull-${formatWibFilenameStamp(options.pulledAtIso)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}
