/**
 * のし紙の寸法と配置（すべて mm）。DOM に触れない純粋な関数だけ。
 * 紙の上の 1 枚ぶん（unit）ごとに、水引の帯・結び目・のし・表書き・名前の位置を決める。
 * 短冊は A4 に 3 枚並べ、切り取り線をつける。
 */

export type PaperId = 'A4' | 'B5' | 'A3' | 'tanzaku';
export type Paper = { id: PaperId; label: string; w: number; h: number; /** 1 枚に並べる数 */ count: number };

export const PAPERS: Record<PaperId, Paper> = {
  A4: { id: 'A4', label: 'A4（210×297mm）', w: 210, h: 297, count: 1 },
  B5: { id: 'B5', label: 'B5（182×257mm）', w: 182, h: 257, count: 1 },
  A3: { id: 'A3', label: 'A3（297×420mm）', w: 297, h: 420, count: 1 },
  tanzaku: { id: 'tanzaku', label: '短冊（60×200mm を A4 に 3 枚）', w: 210, h: 297, count: 3 },
};
export const paperById = (id: string | undefined): Paper => PAPERS[(id ?? '') as PaperId] ?? PAPERS.A4;

export const TANZAKU = { w: 60, h: 200, gap: 6 };

/** CSS の @page（B5 は日本の JIS B5。CSS の B5 は ISO なので mm で書く） */
export const pageCss = (p: Paper) => `@page{size:${p.w}mm ${p.h}mm;margin:0}`;

export type Box = { x: number; y: number; w: number; h: number };

/** 紙の上の 1 枚ぶんの位置 */
export function units(p: Paper): Box[] {
  if (p.id !== 'tanzaku') return [{ x: 0, y: 0, w: p.w, h: p.h }];
  const total = TANZAKU.w * p.count + TANZAKU.gap * (p.count - 1);
  const x0 = (p.w - total) / 2;
  const y0 = (p.h - TANZAKU.h) / 2;
  return Array.from({ length: p.count }, (_, i) => ({ x: x0 + i * (TANZAKU.w + TANZAKU.gap), y: y0, w: TANZAKU.w, h: TANZAKU.h }));
}

export type Layout = {
  w: number;
  h: number;
  /** 水引の帯の中心（上から）。短冊は帯なし（null） */
  band: number | null;
  /** 帯の太さ */
  bandW: number;
  /** 結び目の幅 */
  knot: number;
  noshi: Box;
  omote: { top: number; bottom: number; max: number };
  name: { top: number; bottom: number; max: number };
};

export function layout(w: number, h: number): Layout {
  const strip = w / h < 0.45;
  if (strip) {
    return {
      w,
      h,
      band: null,
      bandW: 0,
      knot: 0,
      noshi: { x: w * 0.36, y: h * 0.03, w: w * 0.28, h: h * 0.12 },
      omote: { top: h * 0.19, bottom: h * 0.6, max: w * 0.5 },
      name: { top: h * 0.65, bottom: h * 0.95, max: w * 0.3 },
    };
  }
  const band = h * 0.4;
  const knot = w * 0.34;
  return {
    w,
    h,
    band,
    bandW: w * 0.035,
    knot,
    noshi: { x: w * 0.8, y: h * 0.035, w: w * 0.085, h: h * 0.15 },
    omote: { top: h * 0.06, bottom: band - knot * 0.4, max: w * 0.15 },
    name: { top: band + knot * 0.64, bottom: h * 0.94, max: w * 0.075 },
  };
}

export const charLen = (s: string) => Array.from(s).length;

/** 縦書きの文字の大きさ（入る範囲で max 以下） */
export function fitSize(text: string, top: number, bottom: number, max: number): number {
  const n = Math.max(1, charLen(text));
  return Math.min(max, ((bottom - top) / n) * 0.96);
}

export type Column = { text: string; x: number; top: number; size: number; kind: 'name' | 'company' | 'sub' };

/** 連名は 3 人まで横に並べる（右が目上）。4 人以上は代表者と「外一同」 */
export function nameList(names: string[]): { cols: string[]; extra: boolean } {
  const list = names.map((s) => s.trim()).filter(Boolean);
  if (list.length <= 3) return { cols: list, extra: false };
  return { cols: [list[0]], extra: true };
}

/** 名前・会社名の列（中央そろえ。右から 会社名 → 1 人目 → 2 人目 …） */
export function nameColumns(L: Layout, names: string[], company = ''): Column[] {
  const { cols, extra } = nameList(names);
  if (!cols.length && !company.trim()) return [];
  const { top, bottom, max } = L.name;
  const n = cols.length;
  // 人数が多いほど少し小さく
  const base = n <= 1 ? max : n === 2 ? max * 0.85 : max * 0.72;
  const longest = Math.max(1, ...cols.map(charLen));
  const size = Math.min(base, ((bottom - top) / longest) * 0.96);
  const colW = size * 1.35;
  const subSize = size * 0.55;
  const comp = company.trim();
  const compSize = comp ? Math.min(size * 0.55, ((bottom - top) / charLen(comp)) * 0.96) : 0;
  const parts: { w: number; col: Omit<Column, 'x'> }[] = [];
  if (comp) parts.push({ w: compSize * 1.6, col: { text: comp, top: top - size * 0.2, size: compSize, kind: 'company' } });
  for (const c of cols) parts.push({ w: colW, col: { text: c, top, size, kind: 'name' } });
  if (extra) parts.push({ w: subSize * 1.8, col: { text: '外一同', top: top + size * 1.2, size: subSize, kind: 'sub' } });
  const total = parts.reduce((s, p) => s + p.w, 0);
  // 名前の列の中心を紙の中央に合わせる（会社名と外一同は脇に添える）
  const nameW = cols.length * colW;
  const compW = comp ? parts[0].w : 0;
  let right = L.w / 2 + nameW / 2 + compW;
  if (!cols.length) right = L.w / 2 + total / 2;
  // 紙からはみ出すときは全体を中央に
  if (right > L.w * 0.96 || right - total < L.w * 0.04) right = L.w / 2 + total / 2;
  const out: Column[] = [];
  for (const p of parts) {
    out.push({ ...p.col, x: right - p.w / 2 });
    right -= p.w;
  }
  return out;
}

/** 縦書きで横に倒す文字（長音・ダッシュ・括弧など） */
export const ROTATE = new Set(['ー', '－', '―', '‐', '-', '〜', '～', '（', '）', '(', ')', '「', '」', '…', '：', ':']);
/** 小さい仮名（右上に寄せる） */
export const SMALL = new Set(Array.from('ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ'));
