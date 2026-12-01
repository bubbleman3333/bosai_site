import { diffDays, shortDate } from '../core/date.ts';
import type { WeightRec } from '../core/types.ts';
import { fmtNum } from './ui.tsx';

/** 体重の折れ線グラフ（独自の SVG）。色だけに頼らず点と数字でも示す */
export function WeightChart(props: { list: WeightRec[]; label: string }) {
  const l = props.list;
  if (l.length === 0) return <p class="muted">記録するとグラフになります。</p>;
  const W = 460;
  const H = 240;
  const pad = { l: 44, r: 16, t: 26, b: 30 };
  const min = Math.min(...l.map((w) => w.kg));
  const max = Math.max(...l.map((w) => w.kg));
  const span = Math.max(max - min, max * 0.04, 0.2);
  const lo = Math.max(0, min - span * 0.25);
  const hi = max + span * 0.25;
  const d0 = l[0].date;
  const days = Math.max(1, diffDays(d0, l[l.length - 1].date));
  const x = (d: string) => pad.l + ((W - pad.l - pad.r) * (l.length === 1 ? 0.5 : diffDays(d0, d) / days));
  const y = (kg: number) => pad.t + (H - pad.t - pad.b) * (1 - (kg - lo) / (hi - lo));
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * i) / 3);
  const path = l.map((w, i) => `${i ? 'L' : 'M'}${x(w.date).toFixed(1)},${y(w.kg).toFixed(1)}`).join(' ');
  const xLabels = l.length <= 4 ? l : [l[0], l[Math.floor(l.length / 2)], l[l.length - 1]];
  const first = l[0];
  const last = l[l.length - 1];
  return (
    <figure class="chart" data-testid="weight-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${props.label}: ${shortDate(first.date)} ${fmtNum(first.kg, 2)}kg から ${shortDate(last.date)} ${fmtNum(last.kg, 2)}kg（${l.length}件）`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} class="grid" />
            <text x={pad.l - 6} y={y(t) + 4} text-anchor="end" class="axis">
              {fmtNum(t, 1)}
            </text>
          </g>
        ))}
        {xLabels.map((w) => (
          <text key={w.id} x={x(w.date)} y={H - 8} text-anchor="middle" class="axis">
            {shortDate(w.date)}
          </text>
        ))}
        <path d={`${path} L${x(last.date).toFixed(1)},${H - pad.b} L${x(first.date).toFixed(1)},${H - pad.b} Z`} class="area" />
        <path d={path} class="line" />
        {l.map((w) => (
          <circle key={w.id} cx={x(w.date)} cy={y(w.kg)} r={l.length > 40 ? 2.5 : 4} class="dot" />
        ))}
        <text x={x(last.date)} y={y(last.kg) - 10} text-anchor={l.length === 1 ? 'middle' : 'end'} class="last-label">
          {fmtNum(last.kg, 2)}kg
        </text>
      </svg>
      <figcaption class="visually-hidden">体重の推移（kg）</figcaption>
    </figure>
  );
}
