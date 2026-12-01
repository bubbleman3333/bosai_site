import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja';
import type { QuizDefinition, TypeDef } from '../quizzes/types';
import { t } from './i18n';
import { wrapText } from './wrapText';

type ShindanType = TypeDef;

export const FONT_FAMILY = "'Zen Maru Gothic', sans-serif";
const INK = '#2B1B4A';
const INK_SOFT = '#6B5A8E';
const LINE = '#F3D6EC';
const PURPLE_DEEP = '#6D3FE0';

export const CARD_SIZE = {
  download: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  og: { width: 1200, height: 630 },
} as const;

export type CardTheme = 'pop' | 'milky' | 'sticker';
export type CardSize = 'feed' | 'story';
export const CARD_THEMES: CardTheme[] = ['pop', 'milky', 'sticker'];
export const CARD_SIZES: CardSize[] = ['feed', 'story'];

export function cardDimensions(size: CardSize = 'feed') {
  return size === 'story' ? CARD_SIZE.story : CARD_SIZE.download;
}

/**
 * 縦長カードの配置。story（1080×1920）は上下 250px に重要な文字を置かないよう、feed の配置を 250px 下げる
 */
function layout(size: CardSize, theme: CardTheme = 'pop') {
  const dy = size === 'story' ? 250 : 0;
  // sticker の feed は外枠（下端から 24px）に URL がかからないよう少し上げる
  const lift = theme === 'sticker' && size === 'feed' ? 22 : 0;
  return { pillY: 82 + dy, py: 150 + dy, hashY: 1262 + dy - lift / 2, urlY: 1330 + dy - lift };
}

export interface CardOptions {
  variant: 'download' | 'og';
  /** 成分 %（download のみ使用） */
  percents?: Record<string, number>;
  /** 診断の定義（既定は推し活いきもの診断の日本語） */
  quiz?: QuizDefinition;
  /** download のデザイン（og は pop 固定） */
  theme?: CardTheme;
  /** download のサイズ */
  size?: CardSize;
  /** 読み込み済みのいきもの画像。無ければ成分色の丸＋頭文字で代替 */
  image?: CanvasImageSource | null;
  /** カード下部に出す URL 表記 */
  urlLabel?: string;
  fontFamily?: string;
}

type Ctx = CanvasRenderingContext2D;

function font(ctx: Ctx, weight: number, size: number, family: string) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function background(ctx: Ctx, w: number, h: number, from: string, to: string) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 星・丸のちりばめ（決まった位置）
  const dots: [number, number, number][] = [
    [0.08, 0.06, 10], [0.9, 0.05, 14], [0.95, 0.4, 8], [0.04, 0.55, 12],
    [0.92, 0.78, 16], [0.07, 0.93, 9], [0.5, 0.97, 7], [0.75, 0.02, 6],
  ];
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (const [px, py, r] of dots) {
    ctx.beginPath();
    ctx.arc(px * w, py * h, r * (w / 1080), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 縦長カードの背景（テーマ別）。パネルの塗り・枠の色を返す */
function themedBackground(ctx: Ctx, theme: CardTheme, w: number, h: number, from: string, to: string) {
  if (theme === 'milky') {
    ctx.fillStyle = '#FFF5FB';
    ctx.fillRect(0, 0, w, h);
    // 淡い成分色の丸模様
    const dots: [number, number, number, string][] = [
      [0.12, 0.1, 120, from], [0.88, 0.16, 90, to], [0.06, 0.5, 70, to], [0.95, 0.55, 110, from],
      [0.15, 0.9, 100, from], [0.82, 0.92, 130, to], [0.5, 0.03, 50, to], [0.55, 0.98, 60, from],
    ];
    for (const [px, py, r, c] of dots) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(px * w, py * h, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return { panelStroke: LINE, panelStrokeWidth: 6 };
  }
  if (theme === 'sticker') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    // 黄色の水玉
    ctx.fillStyle = '#FFD84D';
    for (let y = 30; y < h; y += 90) {
      for (let x = (y / 90) % 2 ? 75 : 30; x < w; x += 90) {
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 太いプラムの枠線 12px
    ctx.strokeStyle = INK;
    ctx.lineWidth = 12;
    roundRect(ctx, 18, 18, w - 36, h - 36, 56);
    ctx.stroke();
    return { panelStroke: INK, panelStrokeWidth: 6 };
  }
  background(ctx, w, h, from, to);
  return { panelStroke: '', panelStrokeWidth: 0 };
}

function pill(ctx: Ctx, text: string, cx: number, cy: number, size: number, family: string, fg = INK) {
  font(ctx, 700, size, family);
  const tw = ctx.measureText(text).width;
  const padX = size * 0.8;
  const h = size * 1.8;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, cx - tw / 2 - padX, cy - h / 2, tw + padX * 2, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + size * 0.04);
}

function drawAnimal(ctx: Ctx, type: ShindanType, image: CanvasImageSource | null | undefined, x: number, y: number, size: number, family: string, color = '#FF5FA2') {
  // 背景の丸
  ctx.fillStyle = '#FFF5FB';
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  if (image) {
    const pad = size * 0.14;
    ctx.drawImage(image, x + pad, y + pad, size - pad * 2, size - pad * 2);
  } else {
    // 代替: 成分色の丸＋頭文字
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.38, 0, Math.PI * 2);
    ctx.fill();
    font(ctx, 700, size * 0.36, family);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(Array.from(type.name).slice(-1)[0] ?? '', x + size / 2, y + size / 2);
  }
}

/** 1 行に収まるまでフォントを縮める（下限 min）。収まった（または下限の）サイズを返す */
function fitFont(ctx: Ctx, text: string, weight: number, size: number, min: number, maxWidth: number, family: string): number {
  let s = size;
  font(ctx, weight, s, family);
  while (s > min && ctx.measureText(text).width > maxWidth) {
    s -= 2;
    font(ctx, weight, s, family);
  }
  return s;
}

function heart(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 1.1);
  ctx.bezierCurveTo(cx - r * 2, cy - r * 0.2, cx - r * 0.9, cy - r * 1.6, cx, cy - r * 0.5);
  ctx.bezierCurveTo(cx + r * 0.9, cy - r * 1.6, cx + r * 2, cy - r * 0.2, cx, cy + r * 1.1);
  ctx.fill();
}

function fillLines(ctx: Ctx, lines: string[], x: number, y: number, lineHeight: number) {
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
}

/** 結果カード（download: 1080×1350）/ OGP 画像（og: 1200×630）を描く */
export function drawCard(ctx: Ctx, type: ShindanType, opts: CardOptions): void {
  const family = opts.fontFamily ?? FONT_FAMILY;
  const def = opts.quiz ?? OSHIKATSU_JA;
  const els = Object.fromEntries(def.elements.map((e) => [e.key, e]));
  const from = els[type.main].color;
  const to = els[type.sub].color;
  const SITE_NAME = def.title;
  const HASHTAG = def.hashtag;
  const measure = (s: string) => ctx.measureText(s).width;

  if (opts.variant === 'og') {
    const { width: W, height: H } = CARD_SIZE.og;
    background(ctx, W, H, from, to);
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 40, 40, W - 80, H - 80, 40);
    ctx.fill();
    drawAnimal(ctx, type, opts.image, 90, 125, 380, family, from);

    const x = 520;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    font(ctx, 700, 34, family);
    ctx.fillStyle = PURPLE_DEEP;
    ctx.fillText(SITE_NAME, x, 140);

    const nameSize = fitFont(ctx, type.name, 700, 80, 56, W - x - 90, family);
    ctx.fillStyle = INK;
    const nameLines = wrapText(measure, type.name, W - x - 90);
    fillLines(ctx, nameLines, x, 245, nameSize * 1.15);
    const afterName = 245 + (nameLines.length - 1) * nameSize * 1.15;

    font(ctx, 500, 38, family);
    ctx.fillStyle = INK_SOFT;
    fillLines(ctx, wrapText(measure, type.catch, W - x - 90).slice(0, 2), x, afterName + 75, 56);

    // 成分の色見本
    def.elements.forEach(({ key: k, color }, i) => {
      const isKey = k === type.main || k === type.sub;
      ctx.fillStyle = color;
      ctx.globalAlpha = isKey ? 1 : 0.25;
      roundRect(ctx, x + i * 70, 450, 56, 20, 10);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    font(ctx, 700, 32, family);
    ctx.fillStyle = PURPLE_DEEP;
    ctx.fillText(`#${HASHTAG}`, x, 535);
    return;
  }

  const theme = opts.theme ?? 'pop';
  const size = opts.size ?? 'feed';
  const { width: W, height: H } = cardDimensions(size);
  const L = layout(size, theme);
  const deco = themedBackground(ctx, theme, W, H, from, to);
  pill(ctx, SITE_NAME, W / 2, L.pillY, 36, family);
  if (theme !== 'pop') {
    // 白地の上でもピルの輪郭が見えるように
    ctx.strokeStyle = theme === 'sticker' ? INK : LINE;
    ctx.lineWidth = 4;
    font(ctx, 700, 36, family);
    const tw = ctx.measureText(SITE_NAME).width;
    roundRect(ctx, W / 2 - tw / 2 - 28.8, L.pillY - 32.4, tw + 57.6, 64.8, 32.4);
    ctx.stroke();
  }

  const px = 60;
  const py = L.py;
  const pw = W - 120;
  const ph = 1060;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, px, py, pw, ph, 48);
  ctx.fill();
  if (deco.panelStrokeWidth) {
    ctx.strokeStyle = deco.panelStroke;
    ctx.lineWidth = deco.panelStrokeWidth;
    ctx.stroke();
  }

  drawAnimal(ctx, type, opts.image, W / 2 - 150, py + 40, 300, family, from);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  font(ctx, 700, 34, family);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(def.ui.cardYourType, W / 2, py + 400);

  fitFont(ctx, type.name, 700, 86, 60, pw - 80, family);
  ctx.fillStyle = INK;
  const nameLines = wrapText(measure, type.name, pw - 80);
  fillLines(ctx, nameLines, W / 2, py + 500, 96);
  let y = py + 500 + (nameLines.length - 1) * 96;

  font(ctx, 500, 40, family);
  ctx.fillStyle = PURPLE_DEEP;
  const catchLines = wrapText(measure, type.catch, pw - 120);
  fillLines(ctx, catchLines, W / 2, y + 70, 54);
  y += 70 + (catchLines.length - 1) * 54;

  // 成分バー
  const percents = opts.percents;
  const barX = px + 200;
  const barW = pw - 200 - 170;
  let by = y + 60;
  for (const el of def.elements) {
    const k = el.key;
    font(ctx, 700, 36, family);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.fillText(el.name, px + 70, by + 30);
    ctx.fillStyle = LINE;
    roundRect(ctx, barX, by, barW, 40, 20);
    ctx.fill();
    const p = percents ? percents[k] : 0;
    if (p > 0) {
      ctx.fillStyle = el.color;
      roundRect(ctx, barX, by, Math.max(40, (barW * p) / 100), 40, 20);
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = INK;
    ctx.fillText(percents ? `${p}%` : '-', px + pw - 60, by + 32);
    by += 66;
  }

  // 相棒
  const best = def.types.find((x) => x.id === type.best);
  ctx.textAlign = 'center';
  font(ctx, 700, 34, family);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(t(def.ui.cardBest, { name: best ? best.name : '' }), W / 2, py + ph - 50);

  pill(ctx, `#${HASHTAG}`, W / 2, L.hashY, 34, family, PURPLE_DEEP);
  if (theme !== 'pop') {
    ctx.strokeStyle = theme === 'sticker' ? INK : LINE;
    ctx.lineWidth = 4;
    font(ctx, 700, 34, family);
    const tw = ctx.measureText(`#${HASHTAG}`).width;
    roundRect(ctx, W / 2 - tw / 2 - 27.2, L.hashY - 30.6, tw + 54.4, 61.2, 30.6);
    ctx.stroke();
  }
  if (opts.urlLabel) {
    font(ctx, 700, 26, family);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = theme === 'pop' ? 'rgba(43,27,74,0.75)' : INK_SOFT;
    ctx.fillText(opts.urlLabel, W / 2, L.urlY);
  }
}

/** トップ用の既定 OGP 画像（1200×630） */
export function drawDefaultOg(
  ctx: Ctx,
  images: { type: ShindanType; image: CanvasImageSource | null }[],
  fontFamily: string = FONT_FAMILY,
  def: QuizDefinition = OSHIKATSU_JA,
): void {
  const SITE_NAME = def.title;
  const els = Object.fromEntries(def.elements.map((e) => [e.key, e]));
  const { width: W, height: H } = CARD_SIZE.og;
  background(ctx, W, H, '#FF7EB6', '#7C5CFF');
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, 40, 40, W - 80, H - 80, 40);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  font(ctx, 700, 40, fontFamily);
  ctx.fillStyle = PURPLE_DEEP;
  ctx.fillText(def.tagline, W / 2, 140);
  font(ctx, 700, 96, fontFamily);
  ctx.fillStyle = INK;
  ctx.fillText(SITE_NAME, W / 2, 250);
  // 12 いきもの
  const size = 110;
  const gap = 24;
  const perRow = 6;
  const rowW = perRow * size + (perRow - 1) * gap;
  images.forEach(({ type, image }, i) => {
    const r = Math.floor(i / perRow);
    const c = i % perRow;
    drawAnimal(ctx, type, image, (W - rowW) / 2 + c * (size + gap), 282 + r * (size + 10), size, fontFamily, els[type.main]?.color);
  });
  ctx.textAlign = 'center';
  font(ctx, 700, 26, fontFamily);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(`${def.meta}　#${def.hashtag}`, W / 2, 558);
}

/** 画像を読み込む。失敗時は null（代替描画に切り替える） */
export function loadImage(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** 描画前にフォントを読み込む（unicode-range 分割に対応するため描く文字を渡す）。失敗しても続行 */
export async function ensureFonts(text: string): Promise<void> {
  try {
    if (!('fonts' in document)) return;
    await Promise.all([
      document.fonts.load(`500 40px 'Zen Maru Gothic'`, text),
      document.fonts.load(`700 40px 'Zen Maru Gothic'`, text),
    ]);
  } catch {
    /* sans-serif で描く */
  }
}

/** カードに描く文字列（フォント事前読み込み用） */
export function cardText(type: ShindanType, def: QuizDefinition = OSHIKATSU_JA): string {
  const best = def.types.find((x) => x.id === type.best);
  return [
    def.title, def.tagline, type.name, type.catch, def.ui.cardYourType, def.ui.cardBest,
    best?.name ?? '', def.hashtag, '#%0123456789-./:×', def.meta, def.ui.pairCardHeading, def.ui.pairOgLead,
    ...def.elements.map((e) => e.name),
  ].join('');
}

export interface PairCardOptions {
  imageA?: CanvasImageSource | null;
  imageB?: CanvasImageSource | null;
  urlLabel?: string;
  fontFamily?: string;
  quiz?: QuizDefinition;
}

/** 相性カード（1080×1350） */
export function drawPairCard(
  ctx: Ctx,
  a: ShindanType,
  b: ShindanType,
  result: { label: string; percent: number; activity: string },
  opts: PairCardOptions = {},
): void {
  const family = opts.fontFamily ?? FONT_FAMILY;
  const def = opts.quiz ?? OSHIKATSU_JA;
  const els = Object.fromEntries(def.elements.map((e) => [e.key, e]));
  const measure = (s: string) => ctx.measureText(s).width;
  const { width: W, height: H } = CARD_SIZE.download;
  background(ctx, W, H, els[a.main].color, els[b.main].color);
  pill(ctx, def.title, W / 2, 82, 36, family);

  const px = 60;
  const py = 150;
  const pw = W - 120;
  const ph = 1060;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, px, py, pw, ph, 48);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  font(ctx, 700, 38, family);
  ctx.fillStyle = PURPLE_DEEP;
  ctx.fillText(def.ui.pairCardHeading, W / 2, py + 80);

  const size = 250;
  drawAnimal(ctx, a, opts.imageA, W / 2 - size - 60, py + 120, size, family, els[a.main].color);
  drawAnimal(ctx, b, opts.imageB, W / 2 + 60, py + 120, size, family, els[b.main].color);
  font(ctx, 700, 64, family);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText('×', W / 2, py + 120 + size / 2 + 22);

  // 名前
  ctx.fillStyle = INK;
  for (const [tp, cx] of [[a, W / 2 - size / 2 - 60], [b, W / 2 + size / 2 + 60]] as const) {
    fitFont(ctx, tp.name, 700, 40, 26, 400, family);
    ctx.fillText(tp.name, cx, py + 120 + size + 64);
  }

  // 相性 %
  font(ctx, 700, 150, family);
  ctx.fillStyle = INK;
  ctx.fillText(`${result.percent}%`, W / 2, py + 640);
  font(ctx, 700, 46, family);
  ctx.fillStyle = PURPLE_DEEP;
  fitFont(ctx, result.label, 700, 46, 30, pw - 100, family);
  ctx.fillText(result.label, W / 2, py + 720);

  font(ctx, 500, 36, family);
  ctx.fillStyle = INK_SOFT;
  const lines = wrapText(measure, result.activity, pw - 140).slice(0, 3);
  fillLines(ctx, lines, W / 2, py + 820, 54);

  pill(ctx, `#${def.hashtag}`, W / 2, 1262, 34, family, PURPLE_DEEP);
  if (opts.urlLabel) {
    font(ctx, 700, 26, family);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(43,27,74,0.75)';
    ctx.fillText(opts.urlLabel, W / 2, 1330);
  }
  void H;
}

/** 相性ページ共通の OGP 画像（1200×630） */
export function drawPairOg(
  ctx: Ctx,
  images: { type: ShindanType; image: CanvasImageSource | null }[],
  fontFamily: string = FONT_FAMILY,
  def: QuizDefinition = OSHIKATSU_JA,
): void {
  const { width: W, height: H } = CARD_SIZE.og;
  const els = Object.fromEntries(def.elements.map((e) => [e.key, e]));
  background(ctx, W, H, '#FF7EB6', '#7C5CFF');
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, 40, 40, W - 80, H - 80, 40);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  font(ctx, 700, 36, fontFamily);
  ctx.fillStyle = PURPLE_DEEP;
  ctx.fillText(def.title, W / 2, 130);
  font(ctx, 700, 92, fontFamily);
  ctx.fillStyle = INK;
  ctx.fillText(def.ui.pairCardHeading, W / 2, 240);
  // 2 匹ずつ 3 組
  const size = 120;
  const pairs = [[0, 3], [4, 7], [11, 8]];
  pairs.forEach(([i, j], k) => {
    const cx = W / 2 + (k - 1) * 340;
    const A = images[i];
    const B = images[j];
    if (!A || !B) return;
    drawAnimal(ctx, A.type, A.image, cx - size - 10, 300, size, fontFamily, els[A.type.main]?.color);
    drawAnimal(ctx, B.type, B.image, cx + 10, 300, size, fontFamily, els[B.type.main]?.color);
    heart(ctx, cx, 362, 16, '#FF5FA2');
  });
  font(ctx, 700, 40, fontFamily);
  ctx.fillStyle = INK;
  ctx.fillText(def.ui.pairOgLead, W / 2, 485);
  font(ctx, 700, 28, fontFamily);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(`#${def.hashtag}`, W / 2, 545);
  void H;
}
