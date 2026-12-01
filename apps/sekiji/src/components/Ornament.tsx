import type { Ornament as Kind } from '../lib/templates.ts';

/** 紙面の飾り（独自の簡単な図形）。w・h は mm。紙面いっぱいに重ねて置く */
export function Ornament({ kind, w, h, color }: { kind: Kind; w: number; h: number; color: string }) {
  if (kind === 'none') return null;
  const c = color;
  const m = Math.min(w, h);
  const s = m / 100; // 飾りの大きさの単位
  const corner = (draw: (x: number, y: number, fx: number, fy: number) => preact.JSX.Element) => (
    <>
      {draw(0, 0, 1, 1)}
      {draw(w, 0, -1, 1)}
      {draw(0, h, 1, -1)}
      {draw(w, h, -1, -1)}
    </>
  );
  let body: preact.JSX.Element;
  switch (kind) {
    case 'mizuhiki': {
      // 上の帯に 3 本の水引と、真ん中の結び
      const y = 6 * s + 4;
      const lines = [0, 1.2, 2.4].map((d) => (
        <path key={d} d={`M ${w * 0.08} ${y + d * s} C ${w * 0.3} ${y - 4 * s + d * s}, ${w * 0.4} ${y + 6 * s + d * s}, ${w / 2} ${y + d * s} S ${w * 0.75} ${y - 4 * s + d * s}, ${w * 0.92} ${y + d * s}`} fill="none" stroke={c} stroke-width={0.35 * s + 0.15} />
      ));
      body = (
        <>
          {lines}
          <circle cx={w / 2} cy={y + 1.2 * s} r={2.2 * s} fill="none" stroke={c} stroke-width={0.5 * s} />
          <rect x={3} y={3} width={w - 6} height={h - 6} fill="none" stroke={c} stroke-width={0.2} opacity={0.6} />
        </>
      );
      break;
    }
    case 'asanoha':
      body = corner((x, y, fx, fy) => {
        const r = 9 * s;
        const cx = x + fx * (r + 4);
        const cy = y + fy * (r + 4);
        const pts = Array.from({ length: 6 }, (_, i) => [cx + r * Math.cos((Math.PI / 3) * i), cy + r * Math.sin((Math.PI / 3) * i)]);
        return (
          <g key={`${x}-${y}`} stroke={c} stroke-width={0.3 * s + 0.1} fill="none">
            <polygon points={pts.map((p) => p.join(',')).join(' ')} />
            {pts.map((p, i) => (
              <line key={i} x1={cx} y1={cy} x2={p[0]} y2={p[1]} />
            ))}
            {pts.map((p, i) => {
              const q = pts[(i + 1) % 6];
              return <line key={`m${i}`} x1={cx} y1={cy} x2={(p[0] + q[0]) / 2} y2={(p[1] + q[1]) / 2} opacity={0.6} />;
            })}
          </g>
        );
      });
      break;
    case 'sakura': {
      const flower = (cx: number, cy: number, r: number, k: string) => (
        <g key={k} fill={c} opacity={0.75}>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
            return <ellipse key={i} cx={cx + r * 0.55 * Math.cos(a)} cy={cy + r * 0.55 * Math.sin(a)} rx={r * 0.42} ry={r * 0.28} transform={`rotate(${(a * 180) / Math.PI + 90} ${cx + r * 0.55 * Math.cos(a)} ${cy + r * 0.55 * Math.sin(a)})`} />;
          })}
          <circle cx={cx} cy={cy} r={r * 0.15} fill="#fff" />
        </g>
      );
      body = corner((x, y, fx, fy) => (
        <g key={`${x}-${y}`}>
          {flower(x + fx * 10 * s, y + fy * 10 * s, 6 * s, 'a')}
          {flower(x + fx * 22 * s, y + fy * 6 * s, 3.5 * s, 'b')}
          {flower(x + fx * 6 * s, y + fy * 22 * s, 3 * s, 'c')}
        </g>
      ));
      break;
    }
    case 'kikko': {
      const r = 3.2 * s;
      const row = (y: number, k: string) => (
        <g key={k} stroke={c} fill="none" stroke-width={0.25 * s + 0.1}>
          {Array.from({ length: Math.floor(w / (r * 1.8)) }, (_, i) => {
            const cx = r + i * r * 1.8 + 2;
            return <polygon key={i} points={Array.from({ length: 6 }, (_, j) => `${cx + r * Math.cos((Math.PI / 3) * j)},${y + r * Math.sin((Math.PI / 3) * j)}`).join(' ')} />;
          })}
        </g>
      );
      body = (
        <>
          {row(r + 3, 't')}
          {row(h - r - 3, 'b')}
        </>
      );
      break;
    }
    case 'leaf':
      body = corner((x, y, fx, fy) => (
        <g key={`${x}-${y}`} stroke={c} fill="none" stroke-width={0.3 * s + 0.1}>
          <path d={`M ${x + fx * 3} ${y + fy * 26 * s} Q ${x + fx * 6 * s} ${y + fy * 6 * s} ${x + fx * 26 * s} ${y + fy * 3}`} />
          {[0.25, 0.5, 0.75].map((t) => {
            const px = x + fx * (3 + (26 * s - 3) * t * 0.7);
            const py = y + fy * (26 * s - (26 * s - 3) * t * 0.9);
            return <ellipse key={t} cx={px + fx * 2.5 * s} cy={py} rx={2.6 * s} ry={1.2 * s} fill={c} opacity={0.55} transform={`rotate(${fx * fy * -40} ${px + fx * 2.5 * s} ${py})`} />;
          })}
        </g>
      ));
      break;
    case 'double':
      body = (
        <>
          <rect x={4} y={4} width={w - 8} height={h - 8} fill="none" stroke={c} stroke-width={0.6} />
          <rect x={5.6} y={5.6} width={w - 11.2} height={h - 11.2} fill="none" stroke={c} stroke-width={0.2} />
        </>
      );
      break;
    case 'dots':
      body = <rect x={4} y={4} width={w - 8} height={h - 8} fill="none" stroke={c} stroke-width={0.6} stroke-dasharray="0.1 2.2" stroke-linecap="round" />;
      break;
    case 'round':
      body = (
        <>
          <rect x={4} y={4} width={w - 8} height={h - 8} rx={6} fill="none" stroke={c} stroke-width={0.35} />
          {corner((x, y, fx, fy) => <circle key={`${x}-${y}`} cx={x + fx * 9} cy={y + fy * 9} r={1.2} fill={c} />)}
        </>
      );
      break;
    default:
      body = <rect x={4} y={4} width={w - 8} height={h - 8} fill="none" stroke={c} stroke-width={0.25} />;
  }
  return (
    <svg class="ornament" viewBox={`0 0 ${w} ${h}`} width={`${w}mm`} height={`${h}mm`} aria-hidden="true">
      {body}
    </svg>
  );
}
