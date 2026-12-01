/**
 * フォントサイズの自動縮小。枠に入りきるいちばん大きな文字の大きさ（pt）を出す。
 * 全角は 1 文字 1em、半角は 0.55em として長さを見積もる（実際の字形より少し大きめ）。
 */
import { MM_PER_PT } from './layout.ts';

export function emLength(s: string): number {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    n += c < 0x2000 || (c >= 0xff61 && c <= 0xff9f) ? 0.55 : 1;
  }
  return n;
}

export type FitInput = {
  /** 各行の長さ（em） */
  lines: number[];
  /** 枠の大きさ（mm）。縦書きのときも、紙面の幅・高さで渡す */
  boxW: number;
  boxH: number;
  maxPt: number;
  minPt?: number;
  lineHeight?: number;
  vertical?: boolean;
};

/** 入りきる最大の pt（0.5pt 刻み）。最小より小さくはしない */
export function fitFontSize({ lines, boxW, boxH, maxPt, minPt = 5, lineHeight = 1.35, vertical = false }: FitInput): number {
  const count = Math.max(1, lines.length);
  const longest = Math.max(0, ...lines);
  // 行の進む向き・行を重ねる向き
  const along = vertical ? boxH : boxW;
  const across = vertical ? boxW : boxH;
  const byLen = longest > 0 ? along / (longest * MM_PER_PT) : Infinity;
  const byLines = across / (count * lineHeight * MM_PER_PT);
  const best = Math.min(maxPt, byLen, byLines);
  return Math.max(minPt, Math.floor(best * 2) / 2);
}

/** 1 行の長さに合わせた大きさ（氏名など、1 行に入れたいもの） */
export const fitLine = (len: number, along: number, maxPt: number, minPt = 5) => Math.max(minPt, Math.min(maxPt, Math.floor((along / (Math.max(len, 1) * MM_PER_PT)) * 2) / 2));

export type WeightedLine = { len: number; scale: number };
/**
 * 大きさの違う行（氏名は大きく、郵便番号は小さく）をまとめて入れるときの基準の大きさ（pt）。
 * 各行の大きさ = 基準 × scale。
 */
export function fitWeighted(items: WeightedLine[], along: number, across: number, maxPt: number, minPt = 5, lineHeight = 1.35): number {
  if (!items.length) return maxPt;
  const byLen = Math.min(...items.map((i) => (i.len > 0 ? along / (i.len * i.scale * MM_PER_PT) : Infinity)));
  const sum = items.reduce((n, i) => n + i.scale, 0);
  const byLines = across / (sum * lineHeight * MM_PER_PT);
  return Math.max(minPt, Math.floor(Math.min(maxPt, byLen, byLines) * 2) / 2);
}

/**
 * 基準の大きさを保ったまま、氏名の行（grow が true の行）をどこまで大きくできるか（scale を返す）。
 * 住所が長くて全体が小さくなるときも、氏名は読みやすく大きくする。
 */
export function growScale(items: (WeightedLine & { grow?: boolean })[], along: number, across: number, maxPt: number, from: number, to = 2, minPt = 5, lineHeight = 1.35): { base: number; scale: number } {
  const base = fitWeighted(items, along, across, maxPt, minPt, lineHeight);
  let best = from;
  for (let sc = to; sc > from; sc = Math.round((sc - 0.1) * 10) / 10) {
    const trial = items.map((i) => (i.grow ? { ...i, scale: sc } : i));
    // 氏名が maxPt × from を超えるほど大きくはしない
    if (base * sc > maxPt * from) continue;
    // 最小値で止めずに比べる（止めると、入りきらなくても「入る」と判定してしまう）
    if (fitWeighted(trial, along, across, maxPt, 0, lineHeight) >= base) {
      best = sc;
      break;
    }
  }
  return { base, scale: best };
}
