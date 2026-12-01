import { useState } from 'preact/hooks';
import { comma } from '../lib/num.ts';
import type { YearRow } from '../lib/savings.ts';

/**
 * 積立の推移（年ごとの積み上げ棒: 元本＝積み立てた額、運用益）。
 * 色だけに頼らないよう、凡例・ホバー/フォーカスで値・表（下）を用意する。
 */
export function SavingsChart({ rows }: { rows: YearRow[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (rows.length === 0) return null;
  const W = 640;
  const H = 240;
  const padL = 56;
  const padR = 8;
  const padT = 12;
  const padB = 28;
  const maxV = Math.max(1, ...rows.map((r) => Math.max(r.balance, r.contributed)));
  const step = niceStep(maxV / 4);
  const top = Math.ceil(maxV / step) * step;
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / top);
  const bw = (W - padL - padR) / rows.length;
  const barW = Math.max(2, Math.min(28, bw - 2));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const labelEvery = Math.ceil(rows.length / 10);
  const h = hover !== null ? rows[hover] : null;
  return (
    <figure class="chart" aria-labelledby="chart-cap">
      <figcaption id="chart-cap" class="chart-cap">
        年ごとの残高
        <span class="legend" aria-hidden="true">
          <span class="key key-a" />
          元本（積み立てた額）
          <span class="key key-b" />
          運用益
        </span>
      </figcaption>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${rows.length} 年後の残高 ${comma(rows.at(-1)!.balance)} 円（元本 ${comma(rows.at(-1)!.contributed)} 円）。詳しい値は下の表にあります`} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line class="grid" x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} />
              <text class="tick" x={padL - 6} y={y(t) + 4} text-anchor="end">
                {t >= 10_000 ? `${comma(Math.round(t / 10_000))}万` : comma(t)}
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const x = padL + i * bw + (bw - barW) / 2;
            const c = Math.min(r.contributed, r.balance);
            const g = Math.max(0, r.balance - r.contributed);
            const yC = y(c);
            const yG = y(c + g);
            const rad = Math.min(4, barW / 2);
            return (
              <g key={r.year} class={hover === i ? 'bar on' : 'bar'}>
                <path class="fill-a" d={roundTop(x, yC, barW, y(0) - yC, g > 0 ? 0 : rad)} />
                {g > 0 && y(c) - yG > 2 && <path class="fill-b" d={roundTop(x, yG, barW, yC - yG - 2, rad)} />}
                {(i % labelEvery === labelEvery - 1 || i === rows.length - 1) && (
                  <text class="tick" x={x + barW / 2} y={H - 8} text-anchor="middle">
                    {r.year}
                  </text>
                )}
                <rect class="hit" x={padL + i * bw} y={padT} width={bw} height={H - padT - padB} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
              </g>
            );
          })}
          <line class="axis" x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} />
        </svg>
        {h && (
          <div class="tip" style={{ left: `${((padL + (hover! + 0.5) * bw) / W) * 100}%` }} role="status">
            <b>{h.year} 年後</b>
            <span>残高 {comma(h.balance)} 円</span>
            <span>元本 {comma(h.contributed)} 円</span>
            <span>運用益 {comma(h.gain)} 円</span>
          </div>
        )}
      </div>
      <p class="chart-x" aria-hidden="true">
        経過年数（年）
      </p>
    </figure>
  );
}

function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, raw)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}

/** 上の角だけ丸めた四角 */
function roundTop(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0) return '';
  r = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
