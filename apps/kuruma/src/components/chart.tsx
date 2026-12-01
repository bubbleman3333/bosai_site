/**
 * 独自の SVG グラフ（ライブラリを使わない）。色は CSS 変数から。
 * 数値は表やリストにも出しているので、グラフは要約の aria-label を付けた画像として扱う。
 */
import { fmt, yen } from './ui.tsx';

const W = 440;
const H = 230;
const PAD = { l: 46, r: 12, t: 16, b: 30 };

/** 目盛り（きりのよい数を 4〜5 本） */
function ticks(min: number, max: number, n = 4): number[] {
  if (max <= min) max = min + 1;
  const raw = (max - min) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? raw;
  const start = Math.floor(min / step) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step * 0.001; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 燃費の推移（満タン区間ごとの点と線、平均の破線） */
export function NenpiChart({ points, avg, unit }: { points: { date: string; v: number }[]; avg: number | null; unit: string }) {
  if (points.length < 1) return null;
  const vs = points.map((p) => p.v);
  const lo = Math.min(...vs, avg ?? Infinity);
  const hi = Math.max(...vs, avg ?? -Infinity);
  const ts = ticks(Math.max(0, lo - (hi - lo) * 0.15 - 0.5), hi + (hi - lo) * 0.15 + 0.5);
  const y0 = ts[0];
  const y1 = ts[ts.length - 1];
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (points.length === 1 ? iw / 2 : (iw * i) / (points.length - 1));
  const y = (v: number) => PAD.t + ih - ((v - y0) / (y1 - y0)) * ih;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const every = Math.max(1, Math.ceil(points.length / 5));
  const last = points[points.length - 1];
  const label = `燃費の推移のグラフ。満タン区間 ${points.length} 回、最新 ${fmt(last.v, 1)} ${unit}${avg ? `、平均 ${fmt(avg, 1)} ${unit}` : ''}、最高 ${fmt(Math.max(...vs), 1)}、最低 ${fmt(Math.min(...vs), 1)}`;
  return (
    <figure class="chart" data-testid="nenpi-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {ts.map((t) => (
          <g key={t}>
            <line class="grid-line" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
            <text class="axis" x={PAD.l - 6} y={y(t) + 4} text-anchor="end">
              {fmt(t, 1)}
            </text>
          </g>
        ))}
        {avg !== null && (
          <g>
            <line class="avg-line" x1={PAD.l} x2={W - PAD.r} y1={y(avg)} y2={y(avg)} />
            <text class="avg-text" x={W - PAD.r} y={y(avg) - 6} text-anchor="end">
              平均 {fmt(avg, 1)}
            </text>
          </g>
        )}
        <path class="series" d={path} />
        {points.map((p, i) => (
          <circle key={i} class={`dot ${i === points.length - 1 ? 'last' : ''}`} cx={x(i)} cy={y(p.v)} r={i === points.length - 1 ? 5 : 3.5} />
        ))}
        {points.map((p, i) =>
          i === points.length - 1 || (i % every === 0 && points.length - 1 - i >= every) ? (
            <text key={`l${i}`} class="axis" x={x(i)} y={H - 8} text-anchor={i === points.length - 1 && points.length > 1 ? 'end' : 'middle'}>
              {md(p.date)}
            </text>
          ) : null,
        )}
      </svg>
      <figcaption>燃費（{unit}）の推移。満タンにした給油ごとの値と、全体の平均（破線）</figcaption>
    </figure>
  );
}

/** 月ごとの燃料代（直近 12 か月の棒） */
export function MonthBars({ months }: { months: { key: string; amount: number }[] }) {
  if (!months.length) return null;
  const list = [...months].sort((a, b) => a.key.localeCompare(b.key)).slice(-12);
  const max = Math.max(...list.map((m) => m.amount), 1);
  const ts = ticks(0, max);
  const top = ts[ts.length - 1];
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const bw = iw / list.length;
  const y = (v: number) => PAD.t + ih - (v / top) * ih;
  const total = list.reduce((s, m) => s + m.amount, 0);
  const label = `月ごとの燃料代の棒グラフ。${list.length} か月で合計 ${yen(total)}。いちばん多い月は ${yen(max)}`;
  return (
    <figure class="chart" data-testid="month-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {ts.map((t) => (
          <g key={t}>
            <line class="grid-line" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
            <text class="axis" x={PAD.l - 6} y={y(t) + 4} text-anchor="end">
              {t >= 10000 ? `${fmt(t / 10000, 1)}万` : fmt(t, 0)}
            </text>
          </g>
        ))}
        {list.map((m, i) => (
          <g key={m.key}>
            <rect class="bar-rect" x={PAD.l + i * bw + bw * 0.18} y={y(m.amount)} width={bw * 0.64} height={Math.max(0, PAD.t + ih - y(m.amount))} rx="3" />
            <text class="axis" x={PAD.l + i * bw + bw / 2} y={H - 8} text-anchor="middle">
              {Number(m.key.slice(5, 7))}月
            </text>
          </g>
        ))}
      </svg>
      <figcaption>月ごとの燃料代（直近 {list.length} か月）</figcaption>
    </figure>
  );
}

/** 累計の総額の推移（車種の比較用。2 本の線） */
export function CumChart({ a, b, names }: { a: number[]; b: number[]; names: [string, string] }) {
  if (a.length < 2) return null;
  const all = [...a, ...b];
  const ts = ticks(Math.min(...all) * 0.9, Math.max(...all));
  const y0 = ts[0];
  const y1 = ts[ts.length - 1];
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (iw * i) / (a.length - 1);
  const y = (v: number) => PAD.t + ih - ((v - y0) / (y1 - y0)) * ih;
  const line = (s: number[]) => s.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const label = `購入価格と維持費の累計の推移。${a.length - 1} 年後に ${names[0]} ${yen(a[a.length - 1])}、${names[1]} ${yen(b[b.length - 1])}`;
  return (
    <figure class="chart" data-testid="cum-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {ts.map((t) => (
          <g key={t}>
            <line class="grid-line" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
            <text class="axis" x={PAD.l - 6} y={y(t) + 4} text-anchor="end">
              {fmt(t / 10000, 0)}万
            </text>
          </g>
        ))}
        <path class="series" d={line(a)} />
        <path class="series b" d={line(b)} />
        {a.map((_, i) =>
          i % Math.max(1, Math.ceil(a.length / 6)) === 0 || i === a.length - 1 ? (
            <text key={i} class="axis" x={x(i)} y={H - 8} text-anchor={i === a.length - 1 ? 'end' : 'middle'}>
              {i}年
            </text>
          ) : null,
        )}
      </svg>
      <figcaption>
        <span class="key a">━ {names[0]}</span> <span class="key b">┅ {names[1]}</span>（購入価格＋維持費の累計。残価は含めない）
      </figcaption>
    </figure>
  );
}
