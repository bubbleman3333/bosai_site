/**
 * ルーレットの角度の計算（純粋な関数）。角度は度、0° が真上（針の位置）、時計回りに増える。
 * 当たりは回す前に crypto の乱数で重みどおりに決め、その扇形の中に針が止まるように回転角を決める。
 * （回転の見た目は演出で、結果の確率は weightedIndex だけで決まる）
 */
import { cryptoSource, randFloat, weightedIndex, type Source } from './rng.ts';

export type Slice = { index: number; start: number; end: number };

/** 重みに比例した扇形（重み 0・除外中は含めない） */
export function slices(weights: readonly number[]): Slice[] {
  const total = weights.reduce((s, w) => s + (w > 0 ? w : 0), 0);
  if (total <= 0) return [];
  const out: Slice[] = [];
  let a = 0;
  weights.forEach((w, index) => {
    if (!(w > 0)) return;
    const span = (w / total) * 360;
    out.push({ index, start: a, end: a + span });
    a += span;
  });
  if (out.length) out[out.length - 1].end = 360;
  return out;
}

const mod360 = (x: number) => ((x % 360) + 360) % 360;

/** ホイールを rotation 度回したとき、針（真上）が指している扇形の index */
export function sliceAt(sl: Slice[], rotation: number): number {
  const a = mod360(-rotation);
  const s = sl.find((x) => a >= x.start && a < x.end);
  return (s ?? sl[sl.length - 1])?.index ?? -1;
}

/**
 * 当たりを決めて、止める角度を返す。current から最低 turns 回転以上まわす。
 * 扇形の端（両側 12%）には止めない（どちらか見分けにくいため）。
 */
export function planSpin(weights: readonly number[], current: number, turns = 5, src: Source = cryptoSource): { index: number; target: number } | null {
  const sl = slices(weights);
  if (!sl.length) return null;
  const index = weightedIndex(weights, src);
  const s = sl.find((x) => x.index === index)!;
  const span = s.end - s.start;
  const at = s.start + span * (0.12 + 0.76 * randFloat(src));
  // 針が at を指す回転 = -at（mod 360）
  const base = mod360(-at);
  let target = current - mod360(current) + base;
  while (target < current + turns * 360) target += 360;
  return { index, target };
}

/** 減速の曲線（最後にゆっくり止まる） */
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** 扇形の SVG パス（中心 cx,cy・半径 r） */
export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  if (end - start >= 359.999) return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  const p = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(rad)).toFixed(3)} ${(cy + r * Math.sin(rad)).toFixed(3)}`;
  };
  const large = end - start > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${p(start)} A ${r} ${r} 0 ${large} 1 ${p(end)} Z`;
}

/** 背景色に対して読みやすい文字色（黒か白） */
export function inkFor(hex: string): string {
  const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return '#111';
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // 白との対比と黒との対比の大きい方
  return (1.05 / (L + 0.05) > (L + 0.05) / 0.05 ? '#ffffff' : '#111111');
}
