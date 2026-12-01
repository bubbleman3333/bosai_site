/**
 * のし紙・袋の図に使う SVG の部品（このサイト独自の簡易な絵）。
 * 座標はどれも呼び出し側の単位（のし紙は mm）。縦書きは 1 文字ずつ並べる（ブラウザに左右されない）。
 */
import { ROTATE, SMALL } from '../lib/noshigami.ts';
import { COLORS, type MizuhikiColor, type Musubi } from '../data/scenes.ts';

export const MINCHO = "'Yu Mincho', YuMincho, 'Hiragino Mincho ProN', 'Hiragino Mincho Pro', 'Noto Serif JP', 'Noto Serif CJK JP', 'IPAexMincho', 'IPAMincho', 'MS PMincho', serif";
export const INK = '#141414';
export const USUZUMI = '#707070';

/** 縦書きの文字列（x は列の中心、top は 1 文字目の上端） */
export function VText({ text, x, top, size, fill = INK, weight = 500, gapAfterFirst = 0 }: { text: string; x: number; top: number; size: number; fill?: string; weight?: number; gapAfterFirst?: number }) {
  const chars = Array.from(text);
  return (
    <g fill={fill} font-family={MINCHO} font-size={size} font-weight={weight} text-anchor="middle">
      {chars.map((c, i) => {
        const cy = top + size * (i + 0.5) + (i > 0 ? gapAfterFirst : 0);
        if (c === ' ' || c === '　') return null;
        if (ROTATE.has(c))
          return (
            <text key={i} x={x} y={cy} dominant-baseline="central" transform={`rotate(90 ${x} ${cy})`}>
              {c}
            </text>
          );
        if (SMALL.has(c))
          return (
            <text key={i} x={x + size * 0.12} y={cy - size * 0.1} dominant-baseline="central">
              {c}
            </text>
          );
        return (
          <text key={i} x={x} y={cy} dominant-baseline="central">
            {c}
          </text>
        );
      })}
    </g>
  );
}

/** 1 本の水引を、本数ぶんずらして描く（白い水引は灰色のふちどり） */
function Strands({ d, n, gap, color, w }: { d: string; n: number; gap: number; color: string; w: number }) {
  const white = color.toLowerCase() === '#ffffff';
  return (
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      {Array.from({ length: n }, (_, i) => {
        const dy = (i - (n - 1) / 2) * gap;
        return (
          <g key={i} transform={`translate(0 ${dy})`}>
            {white && <path d={d} stroke="#9b9b9b" stroke-width={w * 1.35} />}
            <path d={d} stroke={color} stroke-width={w} />
          </g>
        );
      })}
    </g>
  );
}

/**
 * 水引（帯と結び目）。cx・cy が結び目の中心、width が帯の長さ（左端 x0 から）、k が結び目の幅。
 * 向かって左が淡い色、右が濃い色。
 */
export function Mizuhiki({ x0, width, cx, cy, k, musubi, color, band = true, n = 5 }: { x0: number; width: number; cx: number; cy: number; k: number; musubi: Musubi; color: MizuhikiColor; band?: boolean; n?: number }) {
  const c = COLORS[color];
  const gap = k * 0.03;
  const w = gap * 0.62;
  const L = c.light;
  const D = c.dark;
  // 左右対称の形は、左側の path を作って右側は反転する
  const loopL = `M ${cx} ${cy} C ${cx - k * 0.12} ${cy - k * 0.34}, ${cx - k * 0.5} ${cy - k * 0.3}, ${cx - k * 0.47} ${cy - k * 0.04} C ${cx - k * 0.44} ${cy + k * 0.14}, ${cx - k * 0.16} ${cy + k * 0.06}, ${cx} ${cy}`;
  const tailL = (len: number, spread: number) => `M ${cx} ${cy} C ${cx - k * 0.05} ${cy + k * 0.18}, ${cx - k * spread * 0.6} ${cy + k * len * 0.6}, ${cx - k * spread} ${cy + k * len}`;
  const topLoop = `M ${cx - k * 0.1} ${cy} C ${cx - k * 0.22} ${cy - k * 0.42}, ${cx + k * 0.22} ${cy - k * 0.42}, ${cx + k * 0.1} ${cy}`;
  const sideL = `M ${cx - k * 0.06} ${cy - k * 0.04} C ${cx - k * 0.2} ${cy - k * 0.26}, ${cx - k * 0.42} ${cy - k * 0.14}, ${cx - k * 0.36} ${cy + k * 0.04} C ${cx - k * 0.3} ${cy + k * 0.2}, ${cx - k * 0.1} ${cy + k * 0.14}, ${cx + k * 0.04} ${cy + k * 0.04}`;
  const mirror = `translate(${cx * 2} 0) scale(-1 1)`;
  const left = (d: string) => <Strands d={d} n={n} gap={gap} color={L} w={w} />;
  const right = (d: string) => (
    <g transform={mirror}>
      <Strands d={d} n={n} gap={gap} color={D} w={w} />
    </g>
  );
  return (
    <g data-musubi={musubi} data-color={color}>
      {band && (
        <>
          <Strands d={`M ${x0} ${cy} L ${cx} ${cy}`} n={n} gap={gap} color={L} w={w} />
          <Strands d={`M ${cx} ${cy} L ${x0 + width} ${cy}`} n={n} gap={gap} color={D} w={w} />
        </>
      )}
      {musubi === 'chou' && (
        <>
          {left(tailL(0.5, 0.28))}
          {right(tailL(0.5, 0.28))}
          {left(loopL)}
          {right(loopL)}
        </>
      )}
      {musubi === 'musubikiri' && (
        <>
          {left(tailL(0.5, 0.2))}
          {right(tailL(0.5, 0.2))}
        </>
      )}
      {musubi === 'awaji' && (
        <>
          {left(tailL(0.5, 0.26))}
          {right(tailL(0.5, 0.26))}
          {left(sideL)}
          {right(sideL)}
          <Strands d={topLoop} n={n} gap={gap} color={D} w={w} />
        </>
      )}
      <rect x={cx - k * 0.045} y={cy - gap * n * 0.75} width={k * 0.09} height={gap * n * 1.5} rx={k * 0.02} fill={D} stroke={L === '#ffffff' ? '#9b9b9b' : L} stroke-width={w * 0.4} />
    </g>
  );
}

/** のし（熨斗）の簡易な絵。箱 (x,y,w,h) の中に、少し傾けて描く */
export function NoshiMark({ x, y, w, h, color = '#c5203a' }: { x: number; y: number; w: number; h: number; color?: string }) {
  const p = (pts: [number, number][]) => pts.map(([a, b]) => `${x + a * w},${y + b * h}`).join(' ');
  const cx = x + w / 2;
  const cy = y + h / 2;
  return (
    <g transform={`rotate(-16 ${cx} ${cy})`} data-noshi="">
      <polygon points={p([[0.5, 0], [1, 0.2], [0.82, 1], [0.18, 1], [0, 0.2]])} fill="#fff" stroke={color} stroke-width={w * 0.05} stroke-linejoin="round" />
      <polygon points={p([[0.5, 0.1], [0.82, 0.26], [0.68, 0.92], [0.32, 0.92], [0.18, 0.26]])} fill={color} />
      <polygon points={p([[0.5, 0.2], [0.62, 0.32], [0.55, 0.86], [0.45, 0.86], [0.38, 0.32]])} fill="#f2cf4a" />
    </g>
  );
}

/** 結び方の小さな見本（書き方タブ・水引の説明） */
export function MusubiIcon({ musubi, color = 'kouhaku', label }: { musubi: Musubi; color?: MizuhikiColor; label: string }) {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" role="img" aria-label={label} class="musubi-icon">
      <rect x="0" y="0" width="120" height="80" rx="8" fill="#fff" />
      <Mizuhiki x0={6} width={108} cx={60} cy={34} k={64} musubi={musubi} color={color} />
    </svg>
  );
}
