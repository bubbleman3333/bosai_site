/**
 * WCAG 2.x のコントラスト比と判定、読みやすい文字色の提案。
 */
import { oklchToRgb, relativeLuminance, rgbToHex, rgbToOklch, type Rgb } from './color.ts';

const WHITE: Rgb = { r: 255, g: 255, b: 255 };
const BLACK: Rgb = { r: 0, g: 0, b: 0 };

/** コントラスト比（1〜21） */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** 表示用（小数第 2 位で切り捨て。4.499 を 4.5 と見せて合格に見えないように） */
export const ratioText = (r: number) => `${(Math.floor(r * 100) / 100).toFixed(2)}:1`;

export type Level = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export type Judge = { id: string; label: string; need: number; pass: boolean; criterion: string };

/** 文字の大きさ別・用途別の合否 */
export function judge(ratio: number): Judge[] {
  const rows: [string, string, number, string][] = [
    ['aa-normal', '通常の文字（AA）', 4.5, '1.4.3'],
    ['aa-large', '大きな文字（AA）', 3, '1.4.3'],
    ['aaa-normal', '通常の文字（AAA）', 7, '1.4.6'],
    ['aaa-large', '大きな文字（AAA）', 4.5, '1.4.6'],
    ['ui', 'アイコン・入力欄の枠（AA）', 3, '1.4.11'],
  ];
  return rows.map(([id, label, need, criterion]) => ({ id, label, need, pass: ratio >= need, criterion }));
}

export function level(ratio: number): Level {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

/** 背景に対して白と黒のどちらの文字が読みやすいか */
export function bestBlackOrWhite(bg: Rgb): { color: Rgb; hex: string; ratio: number } {
  const w = contrastRatio(bg, WHITE), k = contrastRatio(bg, BLACK);
  return w >= k ? { color: WHITE, hex: '#ffffff', ratio: w } : { color: BLACK, hex: '#000000', ratio: k };
}

/**
 * 文字色の色相を保ったまま明度（OKLCH の L）だけを動かして、目標のコントラスト比を満たす最も近い色を探す。
 * 明るくする方向と暗くする方向の両方を試し、元の明度からの変化が小さいほうを返す。見つからなければ null。
 */
export function adjustForContrast(fg: Rgb, bg: Rgb, target: number): { color: Rgb; hex: string; ratio: number } | null {
  if (contrastRatio(fg, bg) >= target) return { color: fg, hex: rgbToHex(fg), ratio: contrastRatio(fg, bg) };
  const base = rgbToOklch(fg);
  const tryDir = (dir: 1 | -1) => {
    const end = dir > 0 ? 1 : 0;
    const at = (L: number) => oklchToRgb({ ...base, L });
    if (contrastRatio(at(end), bg) < target) return null;
    let lo = base.L, hi = end;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (contrastRatio(at(mid), bg) >= target) hi = mid;
      else lo = mid;
    }
    // HEX に丸めたあとでも基準を満たすように、少しずつ寄せる
    let L = hi;
    let c = at(L);
    const rounded = (x: Rgb) => ({ r: Math.round(x.r), g: Math.round(x.g), b: Math.round(x.b) });
    for (let i = 0; i < 50 && contrastRatio(rounded(c), bg) < target; i++) {
      L = Math.min(1, Math.max(0, L + dir * 0.002));
      c = at(L);
    }
    const r = rounded(c);
    return contrastRatio(r, bg) >= target ? { color: r, hex: rgbToHex(r), ratio: contrastRatio(r, bg), dist: Math.abs(L - base.L) } : null;
  };
  const cands = [tryDir(1), tryDir(-1)].filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => a.dist - b.dist);
  if (!cands.length) return null;
  const { color, hex, ratio } = cands[0];
  return { color, hex, ratio };
}
