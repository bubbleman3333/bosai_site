/** 時計とお金の絵（SVG。本物の硬貨・紙幣のデザインとは別の簡単な図） */
import { handAngles, polar } from '../lib/clock.ts';

export function ClockFace({ h, m, size = 40, label }: { h: number; m: number; size?: number; label?: string }) {
  const a = handAngles(h, m);
  const hp = polar(50, 50, 25, a.hour);
  const mp = polar(50, 50, 37, a.minute);
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0;
    const p1 = polar(50, 50, 46, i * 6);
    const p2 = polar(50, 50, big ? 41.5 : 44, i * 6);
    ticks.push(<line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#222" stroke-width={big ? 1.4 : 0.6} />);
  }
  const nums = [];
  for (let i = 1; i <= 12; i++) {
    const p = polar(50, 50, 35, i * 30);
    nums.push(
      <text key={i} x={p.x} y={p.y} text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="#222">
        {i}
      </text>,
    );
  }
  return (
    <svg class="clock" viewBox="0 0 100 100" style={{ width: `${size}mm`, height: `${size}mm` }} role="img" aria-label={label ?? 'とけい'} data-h={h} data-m={m} data-hour-angle={a.hour} data-minute-angle={a.minute}>
      <circle cx="50" cy="50" r="48" fill="#fff" stroke="#222" stroke-width="2" />
      {ticks}
      {nums}
      <line class="hand-h" x1="50" y1="50" x2={hp.x} y2={hp.y} stroke="#222" stroke-width="4" stroke-linecap="round" />
      <line class="hand-m" x1="50" y1="50" x2={mp.x} y2={mp.y} stroke="#c2410c" stroke-width="2.4" stroke-linecap="round" />
      <circle cx="50" cy="50" r="3" fill="#222" />
    </svg>
  );
}

const COIN: Record<number, { r: number; fill: string; hole?: boolean }> = {
  1: { r: 8.6, fill: '#e6e8ec' },
  5: { r: 9.2, fill: '#ead18a', hole: true },
  10: { r: 9.8, fill: '#d9a27a' },
  50: { r: 9.0, fill: '#dfe2e6', hole: true },
  100: { r: 10.2, fill: '#d3d7dc' },
  500: { r: 11.4, fill: '#e3cf8e' },
};
const BILL: Record<number, string> = { 1000: '#dbe8f6', 5000: '#ece0f3', 10000: '#efe4d3' };

/** 1 枚の硬貨・紙幣（幅は mm） */
export function MoneyItem({ v }: { v: number }) {
  if (v >= 1000) {
    return (
      <svg class="bill" viewBox="0 0 64 32" style={{ width: '25mm', height: '12.5mm' }} role="img" aria-label={`${v}円さつ`}>
        <rect x="1" y="1" width="62" height="30" rx="2" fill={BILL[v] ?? '#eee'} stroke="#333" stroke-width="1.2" />
        <rect x="5" y="5" width="54" height="22" rx="1.5" fill="none" stroke="#666" stroke-width="0.6" stroke-dasharray="2 1.5" />
        <text x="32" y="17" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="800" fill="#222">
          {v}円
        </text>
      </svg>
    );
  }
  const c = COIN[v] ?? COIN[1];
  const s = c.r * 2 + 2;
  const mm = (c.r * 2 + 2) * 0.5;
  return (
    <svg class="coin" viewBox={`0 0 ${s} ${s}`} style={{ width: `${mm}mm`, height: `${mm}mm` }} role="img" aria-label={`${v}円玉`}>
      <circle cx={s / 2} cy={s / 2} r={c.r} fill={c.fill} stroke="#333" stroke-width="0.9" />
      <circle cx={s / 2} cy={s / 2} r={c.r - 1.6} fill="none" stroke="#555" stroke-width="0.4" />
      {c.hole ? (
        <>
          <circle cx={s / 2} cy={s / 2} r={2.4} fill="#fff" stroke="#333" stroke-width="0.7" />
          <text x={s / 2} y={s / 2 - 5} text-anchor="middle" dominant-baseline="central" font-size="5.2" font-weight="800" fill="#222">
            {v}
          </text>
        </>
      ) : (
        <text x={s / 2} y={s / 2} text-anchor="middle" dominant-baseline="central" font-size={v >= 100 ? 6.4 : 7} font-weight="800" fill="#222">
          {v}
        </text>
      )}
    </svg>
  );
}
