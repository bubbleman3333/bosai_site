/**
 * 文字の大きさの自動調整（長い肩書き・名前を枠に収める）。
 * フォントを読み込まずに計算できるよう、全角 1、半角 0.55 の幅で見積もる（明朝・ゴシックのどちらでも大きくは外れない）。
 */

/** 文字列の幅（全角 = 1 em） */
export function emWidth(s: string): number {
  let w = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) w += /[A-Z]/.test(ch) ? 0.65 : ch === ' ' ? 0.3 : 0.55;
    else if (c >= 0xff61 && c <= 0xff9f) w += 0.5; // 半角カナ
    else w += 1;
  }
  return w;
}

export type Fit = { size: number; lines: string[]; shrunk: boolean };

/**
 * 幅 boxMm に収まる文字の大きさ（mm）を返す。base から小さくし、min より小さくなるなら 2 行に分ける。
 * 2 行でも収まらないときは min のまま（はみ出しは CSS で隠す）。
 */
export function fitText(text: string, boxMm: number, baseMm: number, minMm: number, maxLines = 2): Fit {
  const t = text.trim();
  if (!t) return { size: baseMm, lines: [], shrunk: false };
  const w = emWidth(t);
  if (w * baseMm <= boxMm) return { size: baseMm, lines: [t], shrunk: false };
  const one = boxMm / w;
  if (one >= minMm || maxLines < 2) return { size: round2(Math.max(one, minMm)), lines: [t], shrunk: true };
  const [a, b] = splitTwo(t);
  const two = boxMm / Math.max(emWidth(a), emWidth(b));
  return { size: round2(Math.min(baseMm, Math.max(two, minMm))), lines: [a, b], shrunk: true };
}

const round2 = (n: number) => Math.floor(n * 100) / 100;

/** 2 行に分ける位置: 空白があれば真ん中に近い空白、無ければ幅の半分 */
export function splitTwo(t: string): [string, string] {
  const total = emWidth(t);
  const spaces = [...t.matchAll(/[ 　]/g)].map((m) => m.index!);
  if (spaces.length) {
    let best = spaces[0];
    for (const i of spaces) if (Math.abs(emWidth(t.slice(0, i)) - total / 2) < Math.abs(emWidth(t.slice(0, best)) - total / 2)) best = i;
    return [t.slice(0, best).trim(), t.slice(best + 1).trim()];
  }
  const chars = [...t];
  let acc = 0;
  for (let i = 0; i < chars.length; i++) {
    acc += emWidth(chars[i]);
    if (acc >= total / 2) return [chars.slice(0, i + 1).join(''), chars.slice(i + 1).join('')];
  }
  return [t, ''];
}

/** mm → pt（印刷の文字の大きさの表示用） */
export const mmToPt = (mm: number) => Math.round((mm / 25.4) * 72 * 10) / 10;
