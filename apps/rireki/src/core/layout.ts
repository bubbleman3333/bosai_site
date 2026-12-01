/**
 * 履歴書の紙面の割り付け（何行目に何を書くか・欄に収まるか）。印刷の見た目とチェックで同じ値を使う。
 */
import type { Format, Resume, Row } from './types.ts';

export type Line = { y: number; m: number; text: string; align: 'left' | 'center' | 'right' };

/** 1 枚目・2 枚目の学歴・職歴の行数と、免許・資格の行数（A4・B5 で同じ。B5 は全体を縮める） */
export const CAP = { hist1: 16, hist2: 6, lic: 6 } as const;
export const HIST_CAP = CAP.hist1 + CAP.hist2;

/** 1 行に入る文字のおよその数（全角）と、欄の行数 */
export const BOX = {
  row: 40,
  motivation: { jis: { per: 30, lines: 11 }, mhlw: { per: 48, lines: 11 } },
  wish: { per: 48, lines: 6 },
} as const;

export const isIjou = (t: string) => /^\s*以\s*上\s*$/.test(t);
export const isGenzai = (t: string) => /^\s*現在に至る\s*$/.test(t);

/** 学歴・職歴の行（見出し「学歴」「職歴」は中央、最後に「以上」を右寄せ） */
export function historyLines(r: Pick<Resume, 'edu' | 'work'>): Line[] {
  const filled = (x: Row) => x.text.trim() || x.y || x.m;
  const edu = r.edu.filter(filled);
  const work = r.work.filter(filled);
  const out: Line[] = [{ y: 0, m: 0, text: '学歴', align: 'center' }];
  for (const x of edu) out.push({ ...x, align: 'left' });
  out.push({ y: 0, m: 0, text: '職歴', align: 'center' });
  const userIjou = work.length > 0 && isIjou(work[work.length - 1].text);
  const body = userIjou ? work.slice(0, -1) : work;
  if (!body.length) out.push({ y: 0, m: 0, text: 'なし', align: 'left' });
  // 「現在に至る」の行には年月を書かない
  for (const x of body) out.push(isGenzai(x.text) ? { y: 0, m: 0, text: x.text.trim(), align: 'left' } : { ...x, align: isIjou(x.text) ? 'right' : 'left' });
  out.push({ y: 0, m: 0, text: '以上', align: 'right' });
  return out;
}

/** 行を 1 枚目と 2 枚目に分ける（あふれた分は overflow） */
export function splitHistory(lines: Line[]): { p1: Line[]; p2: Line[]; overflow: number } {
  return { p1: lines.slice(0, CAP.hist1), p2: lines.slice(CAP.hist1, HIST_CAP), overflow: Math.max(0, lines.length - HIST_CAP) };
}

/** 文章が何行になるか（改行と 1 行の文字数から。半角は 0.5 文字） */
export function estimateLines(text: string, per: number): number {
  if (!text.trim()) return 0;
  return text
    .replace(/\s+$/, '')
    .split('\n')
    .reduce((n, line) => {
      let w = 0;
      for (const ch of line) w += /[\x20-\x7e｡-ﾟ]/.test(ch) ? 0.5 : 1;
      return n + Math.max(1, Math.ceil(w / per));
    }, 0);
}

export function motivationBox(f: Format) {
  return BOX.motivation[f];
}

/** 字の幅（全角 1・半角 0.5） */
export function textWidth(s: string): number {
  let w = 0;
  for (const ch of s) w += /[\x20-\x7e｡-ﾟ]/.test(ch) ? 0.5 : 1;
  return w;
}
