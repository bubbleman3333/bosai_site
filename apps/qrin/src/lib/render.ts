/**
 * QR コードのデザイン（ドットの形・角の形・色・余白・ロゴ・枠とラベル）を「シーン」（図形の一覧）にする。
 * 同じシーンから SVG 文字列と Canvas の描画を作るので、PNG と SVG の見た目がそろう。DOM に依存しない部分だけ。
 */
import { eccForLogo, isFinder, makeMatrix, type Ecc, type Matrix } from './qr.ts';

export type DotStyle = 'square' | 'rounded' | 'dots' | 'diamond' | 'vbar' | 'hbar';
export type EyeStyle = 'square' | 'rounded' | 'circle' | 'leaf';
export type FrameStyle = 'none' | 'border' | 'band';

export type Design = {
  fg: string;
  bg: string;
  transparent: boolean;
  eyeColor: string; // '' なら fg と同じ
  dot: DotStyle;
  eye: EyeStyle;
  eyeInner: EyeStyle;
  margin: number; // 余白（セル数）
  ecc: Ecc;
  /** ロゴ: null なし / 'icon:wifi' など内蔵アイコン / 'data:...' アップロード画像 */
  logo: string | null;
  logoSize: number; // QR 本体の一辺に対する比率（0.12〜0.3）
  logoClear: boolean; // ロゴの下のドットを消す
  frame: FrameStyle;
  frameColor: string;
  label: string;
  labelColor: string; // '' なら自動
};

export const DEFAULT_DESIGN: Design = {
  fg: '#111111',
  bg: '#ffffff',
  transparent: false,
  eyeColor: '',
  dot: 'square',
  eye: 'square',
  eyeInner: 'square',
  margin: 4,
  ecc: 'M',
  logo: null,
  logoSize: 0.22,
  logoClear: true,
  frame: 'none',
  frameColor: '#111111',
  label: '',
  labelColor: '',
};

export const DOT_STYLES: { id: DotStyle; label: string }[] = [
  { id: 'square', label: '四角' },
  { id: 'rounded', label: '角丸' },
  { id: 'dots', label: '丸' },
  { id: 'diamond', label: 'ひし形' },
  { id: 'vbar', label: '縦線' },
  { id: 'hbar', label: '横線' },
];
export const EYE_STYLES: { id: EyeStyle; label: string }[] = [
  { id: 'square', label: '四角' },
  { id: 'rounded', label: '角丸' },
  { id: 'circle', label: '丸' },
  { id: 'leaf', label: '葉っぱ' },
];
export const FRAME_STYLES: { id: FrameStyle; label: string }[] = [
  { id: 'none', label: 'なし' },
  { id: 'border', label: '線の枠' },
  { id: 'band', label: '帯つきの枠' },
];

export const LABEL_PRESETS = ['スマホで読み取ってください', 'Wi-Fi はこちら', 'メニューはこちら', 'LINE で友だち追加', 'アンケートにご協力ください', 'SCAN ME'];

export type Path = { d: string; fill: string; evenodd?: boolean };
export type Rect = { x: number; y: number; w: number; h: number; r: number; fill?: string; stroke?: string; sw?: number };
export type Scene = {
  width: number;
  height: number;
  rects: Rect[];
  paths: Path[];
  logo: { x: number; y: number; w: number; h: number; plate: Rect | null } | null;
  label: { text: string; x: number; y: number; size: number; fill: string } | null;
  crisp: boolean;
};

const f = (n: number) => (Math.round(n * 1000) / 1000).toString();

/** 4 隅それぞれの半径を持つ角丸四角形のパス（時計回り） */
export function roundRectPath(x: number, y: number, w: number, h: number, r: [number, number, number, number], ccw = false): string {
  const [tl, tr, br, bl] = r.map((v) => Math.max(0, Math.min(v, w / 2, h / 2)));
  if (!ccw) {
    return (
      `M${f(x + tl)} ${f(y)}H${f(x + w - tr)}` +
      (tr ? `A${f(tr)} ${f(tr)} 0 0 1 ${f(x + w)} ${f(y + tr)}` : '') +
      `V${f(y + h - br)}` +
      (br ? `A${f(br)} ${f(br)} 0 0 1 ${f(x + w - br)} ${f(y + h)}` : '') +
      `H${f(x + bl)}` +
      (bl ? `A${f(bl)} ${f(bl)} 0 0 1 ${f(x)} ${f(y + h - bl)}` : '') +
      `V${f(y + tl)}` +
      (tl ? `A${f(tl)} ${f(tl)} 0 0 1 ${f(x + tl)} ${f(y)}` : '') +
      'Z'
    );
  }
  return (
    `M${f(x + tl)} ${f(y)}` +
    (tl ? `A${f(tl)} ${f(tl)} 0 0 0 ${f(x)} ${f(y + tl)}` : '') +
    `V${f(y + h - bl)}` +
    (bl ? `A${f(bl)} ${f(bl)} 0 0 0 ${f(x + bl)} ${f(y + h)}` : '') +
    `H${f(x + w - br)}` +
    (br ? `A${f(br)} ${f(br)} 0 0 0 ${f(x + w)} ${f(y + h - br)}` : '') +
    `V${f(y + tr)}` +
    (tr ? `A${f(tr)} ${f(tr)} 0 0 0 ${f(x + w - tr)} ${f(y)}` : '') +
    'Z'
  );
}

const circlePath = (cx: number, cy: number, r: number) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;

/** 角の形ごとの 4 隅の半径。leaf は外側の角（corner の位置で変わる）以外を丸める */
function eyeRadii(style: EyeStyle, size: number, corner: 'tl' | 'tr' | 'bl'): [number, number, number, number] {
  switch (style) {
    case 'square':
      return [0, 0, 0, 0];
    case 'rounded':
      return [size * 0.28, size * 0.28, size * 0.28, size * 0.28];
    case 'circle':
      return [size / 2, size / 2, size / 2, size / 2];
    case 'leaf': {
      const r = size * 0.45;
      if (corner === 'tl') return [r, 0, r, 0];
      if (corner === 'tr') return [0, r, 0, r];
      return [0, r, 0, r];
    }
  }
}

/** ラベルの文字幅の見積もり（全角 1em、半角 0.58em） */
export function estimateTextWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += /[\u0000-ÿ｡-ﾟ]/.test(ch) ? 0.58 : 1;
  return w * size;
}

export function labelColorFor(d: Design): string {
  if (d.labelColor) return d.labelColor;
  if (d.frame === 'band') return d.bg;
  return d.frame === 'border' ? d.frameColor : d.fg;
}

/**
 * シーンを作る。cell は 1 セルの大きさ（px など任意の単位）。
 * logoHole: ロゴで隠すセルの範囲（ロゴありのとき）
 */
export function buildScene(m: Matrix, d: Design, cell: number): Scene {
  const n = m.size;
  const margin = Math.max(0, Math.min(16, Math.round(d.margin)));
  const qrBox = (n + margin * 2) * cell;
  const hasLabel = d.label.trim().length > 0;
  let bw = 0; // 枠の太さ
  let bottom = 0; // QR の下の帯・ラベルの高さ
  if (d.frame === 'border') {
    bw = 0.8 * cell;
    bottom = hasLabel ? 3.6 * cell : 0;
  } else if (d.frame === 'band') {
    bw = 1.4 * cell;
    bottom = hasLabel ? 4.6 * cell : 0;
  } else {
    bottom = hasLabel ? 3.4 * cell : 0;
  }
  const width = qrBox + bw * 2;
  const height = qrBox + bw * 2 + bottom - (d.frame === 'band' && hasLabel ? bw : 0);
  const ox = bw;
  const oy = bw;
  const rects: Rect[] = [];
  const frameR = d.frame === 'none' ? 0 : 2 * cell;
  if (d.frame === 'band') {
    rects.push({ x: 0, y: 0, w: width, h: height, r: frameR, fill: d.frameColor });
    if (!d.transparent) rects.push({ x: ox, y: oy, w: qrBox, h: qrBox, r: cell * 0.8, fill: d.bg });
  } else {
    if (!d.transparent) rects.push({ x: 0, y: 0, w: width, h: height, r: frameR, fill: d.bg });
    if (d.frame === 'border') rects.push({ x: bw / 2, y: bw / 2, w: width - bw, h: height - bw, r: frameR - bw / 2, stroke: d.frameColor, sw: bw });
  }

  // ロゴの位置（QR 本体の中央）
  const q0x = ox + margin * cell;
  const q0y = oy + margin * cell;
  let logo: Scene['logo'] = null;
  let hole: { a: number; b: number } | null = null;
  if (d.logo) {
    const ratio = Math.max(0.1, Math.min(0.32, d.logoSize));
    // ロゴの一辺をセル単位で奇数にそろえて中央に置く
    let k = Math.round(n * ratio);
    if (k % 2 === 0) k += 1;
    const a = (n - k) / 2;
    const w = k * cell;
    const x = q0x + a * cell;
    const y = q0y + a * cell;
    const pad = cell * 0.5;
    logo = { x: x + pad, y: y + pad, w: w - pad * 2, h: w - pad * 2, plate: d.logoClear ? null : { x, y, w, h: w, r: cell, fill: d.bg } };
    if (d.logoClear) hole = { a, b: a + k };
  }

  // ドット
  const dotParts: string[] = [];
  const isDark = (r: number, c: number) => r >= 0 && c >= 0 && r < n && c < n && m.dark[r * n + c] === 1 && !isFinder(n, r, c) && !(hole && r >= hole.a && r < hole.b && c >= hole.a && c < hole.b);
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (!isDark(r, c)) continue;
      const x = q0x + c * cell;
      const y = q0y + r * cell;
      switch (d.dot) {
        case 'square': {
          // 横に続くセルはまとめる（継ぎ目が出ないように）
          let e = c;
          while (isDark(r, e + 1)) e += 1;
          dotParts.push(`M${f(x)} ${f(y)}h${f((e - c + 1) * cell)}v${f(cell)}h${f(-(e - c + 1) * cell)}Z`);
          c = e;
          break;
        }
        case 'rounded': {
          const rr = cell / 2;
          const up = isDark(r - 1, c);
          const dn = isDark(r + 1, c);
          const lf = isDark(r, c - 1);
          const rt = isDark(r, c + 1);
          dotParts.push(roundRectPath(x, y, cell, cell, [!up && !lf ? rr : 0, !up && !rt ? rr : 0, !dn && !rt ? rr : 0, !dn && !lf ? rr : 0]));
          break;
        }
        case 'dots':
          dotParts.push(circlePath(x + cell / 2, y + cell / 2, cell * 0.46));
          break;
        case 'diamond': {
          const h = cell * 0.56;
          const cx = x + cell / 2;
          const cy = y + cell / 2;
          dotParts.push(`M${f(cx)} ${f(cy - h)}L${f(cx + h)} ${f(cy)}L${f(cx)} ${f(cy + h)}L${f(cx - h)} ${f(cy)}Z`);
          break;
        }
        case 'vbar': {
          if (isDark(r - 1, c)) break; // 縦の連なりの先頭だけ描く
          let e = r;
          while (isDark(e + 1, c)) e += 1;
          const w = cell * 0.8;
          dotParts.push(roundRectPath(x + (cell - w) / 2, y + cell * 0.05, w, (e - r + 1) * cell - cell * 0.1, [w / 2, w / 2, w / 2, w / 2]));
          break;
        }
        case 'hbar': {
          let e = c;
          while (isDark(r, e + 1)) e += 1;
          const h = cell * 0.8;
          dotParts.push(roundRectPath(x + cell * 0.05, y + (cell - h) / 2, (e - c + 1) * cell - cell * 0.1, h, [h / 2, h / 2, h / 2, h / 2]));
          c = e;
          break;
        }
      }
    }
  }
  const eyeColor = d.eyeColor || d.fg;
  const eyeOuter: string[] = [];
  const eyeInner: string[] = [];
  const corners: ['tl' | 'tr' | 'bl', number, number][] = [
    ['tl', 0, 0],
    ['tr', 0, n - 7],
    ['bl', n - 7, 0],
  ];
  for (const [corner, r, c] of corners) {
    const x = q0x + c * cell;
    const y = q0y + r * cell;
    const s7 = 7 * cell;
    const s5 = 5 * cell;
    const s3 = 3 * cell;
    const ro = eyeRadii(d.eye, s7, corner);
    const ri = eyeRadii(d.eye, s5, corner).map((v) => Math.max(0, v - cell * 0.6)) as [number, number, number, number];
    eyeOuter.push(roundRectPath(x, y, s7, s7, ro) + roundRectPath(x + cell, y + cell, s5, s5, ri, true));
    eyeInner.push(roundRectPath(x + 2 * cell, y + 2 * cell, s3, s3, eyeRadii(d.eyeInner, s3, corner)));
  }
  const paths: Path[] = [
    { d: dotParts.join(''), fill: d.fg },
    { d: eyeOuter.join(''), fill: eyeColor, evenodd: true },
    { d: eyeInner.join(''), fill: eyeColor },
  ];

  let label: Scene['label'] = null;
  if (hasLabel) {
    const text = d.label.trim();
    const avail = width - (bw + cell) * 2;
    let size = (d.frame === 'band' ? 2.2 : 2) * cell;
    const est = estimateTextWidth(text, size);
    if (est > avail) size = Math.max(cell * 0.9, (size * avail) / est);
    const bandTop = oy + qrBox;
    const bandH = height - bandTop - (d.frame === 'none' ? 0 : d.frame === 'band' ? 0 : bw);
    label = { text, x: width / 2, y: bandTop + bandH / 2, size, fill: labelColorFor(d) };
  }
  return { width, height, rects, paths, logo, label, crisp: d.dot === 'square' && d.eye === 'square' && d.eyeInner === 'square' };
}

export const FONT_STACK = "'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic UI','Yu Gothic',Meiryo,IPAGothic,sans-serif";

const xmlEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** シーン → SVG 文字列。logoHref はロゴ画像の URL（data: URL） */
export function sceneToSvg(s: Scene, opts: { px?: number; logoHref?: string | null; title?: string } = {}): string {
  const px = opts.px ?? 512;
  const h = Math.round((px * s.height) / s.width);
  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${h}" viewBox="0 0 ${f(s.width)} ${f(s.height)}"${s.crisp ? ' shape-rendering="crispEdges"' : ''}>`,
  ];
  if (opts.title) out.push(`<title>${xmlEsc(opts.title)}</title>`);
  for (const r of s.rects) {
    const attrs = r.stroke ? `fill="none" stroke="${xmlEsc(r.stroke)}" stroke-width="${f(r.sw ?? 1)}"` : `fill="${xmlEsc(r.fill ?? '#fff')}"`;
    out.push(`<rect x="${f(r.x)}" y="${f(r.y)}" width="${f(r.w)}" height="${f(r.h)}"${r.r ? ` rx="${f(r.r)}"` : ''} ${attrs}/>`);
  }
  for (const p of s.paths) if (p.d) out.push(`<path d="${p.d}" fill="${xmlEsc(p.fill)}"${p.evenodd ? ' fill-rule="evenodd"' : ''}/>`);
  if (s.logo && opts.logoHref) {
    const L = s.logo;
    if (L.plate) out.push(`<rect x="${f(L.plate.x)}" y="${f(L.plate.y)}" width="${f(L.plate.w)}" height="${f(L.plate.h)}" rx="${f(L.plate.r)}" fill="${xmlEsc(L.plate.fill ?? '#fff')}"/>`);
    out.push(`<image x="${f(L.x)}" y="${f(L.y)}" width="${f(L.w)}" height="${f(L.h)}" href="${xmlEsc(opts.logoHref)}" preserveAspectRatio="xMidYMid meet"/>`);
  }
  if (s.label) {
    const l = s.label;
    out.push(
      `<text x="${f(l.x)}" y="${f(l.y)}" font-family="${xmlEsc(FONT_STACK)}" font-size="${f(l.size)}" font-weight="700" fill="${xmlEsc(l.fill)}" text-anchor="middle" dominant-baseline="central">${xmlEsc(l.text)}</text>`,
    );
  }
  out.push('</svg>');
  return out.join('');
}

/** 文字列とデザインから、そのまま使えるマトリクスとシーンを作る（ロゴありなら誤り訂正レベルを上げる） */
export function prepare(text: string, d: Design, cell: number): { matrix: Matrix; scene: Scene; ecc: Ecc; raised: boolean } {
  const ecc = eccForLogo(d.ecc, d.logo ? d.logoSize : null);
  const matrix = makeMatrix(text, ecc);
  return { matrix, scene: buildScene(matrix, d, cell), ecc, raised: ecc !== d.ecc };
}

// ---------- 色 ----------

export function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function luminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export type DesignWarning = { level: 'warn' | 'danger'; message: string };

/** 読み取りにくいデザインの警告（色・余白・ロゴの大きさ） */
export function designWarnings(d: Design): DesignWarning[] {
  const w: DesignWarning[] = [];
  const bg = d.transparent ? '#ffffff' : d.bg;
  const cr = contrastRatio(d.fg, bg);
  if (cr < 3) w.push({ level: 'danger', message: `前景と背景のコントラストが低すぎます（${cr.toFixed(1)}：1）。読み取れない可能性が高いので、前景を濃く、背景を明るくしてください。` });
  else if (cr < 4.5) w.push({ level: 'warn', message: `前景と背景のコントラストがやや低めです（${cr.toFixed(1)}：1）。4.5：1 以上がおすすめです。` });
  if (d.eyeColor) {
    const ce = contrastRatio(d.eyeColor, bg);
    if (ce < 3) w.push({ level: 'danger', message: `角（位置検出パターン）の色と背景のコントラストが低すぎます（${ce.toFixed(1)}：1）。` });
  }
  if (!d.transparent && luminance(d.fg) > luminance(d.bg)) w.push({ level: 'warn', message: '前景が背景より明るい「白黒反転」の QR コードは、読み取れないアプリがあります。' });
  if (d.transparent) w.push({ level: 'warn', message: '背景を透明にすると、置く場所の色によっては読み取れません。明るい無地の上に置いてください。' });
  if (d.margin < 2) w.push({ level: 'warn', message: '余白（クワイエットゾーン）が狭いと、周りの模様に紛れて読み取りにくくなります。4 セル以上がおすすめです。' });
  if (d.logo && d.logoSize > 0.27) w.push({ level: 'warn', message: 'ロゴが大きめです。読み取れるか、実際にスマホで確認してください。' });
  return w;
}
