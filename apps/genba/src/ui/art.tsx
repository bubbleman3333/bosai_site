/** 場面の絵。図形だけで描いた SVG（写真や外部の画像は使わない） */
import type { ComponentChildren } from 'preact';
import type { Art as ArtId } from '../sim/types.ts';

/** 時刻に合わせた空の色（上・下） */
export function sky(t: number): [string, string] {
  if (t < 420) return ['#5b6fa8', '#f3b58c'];
  if (t < 960) return ['#6fb1e6', '#d9eefb'];
  if (t < 1050) return ['#e08a5a', '#f8d9a0'];
  if (t < 1110) return ['#3d4a7c', '#c97b6b'];
  return ['#0f1730', '#2a355e'];
}
const Person = ({ x, y, s = 1, c, hair = '#2b2b33' }: { x: number; y: number; s?: number; c: string; hair?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-26 70 Q-26 24 0 24 Q26 24 26 70 Z" fill={c} />
    <circle cx="0" cy="6" r="15" fill="#e9bd98" />
    <path d="M-16 6 Q-18 -14 0 -14 Q18 -14 16 6 Q8 -4 -4 -4 Q-12 -3 -16 6 Z" fill={hair} />
  </g>
);
const City = ({ night }: { night: boolean }) => (
  <g fill={night ? '#1a2342' : '#8ea6bf'}>
    {[[0, 90, 60], [56, 60, 44], [104, 100, 70], [178, 74, 40], [222, 110, 80], [306, 66, 50], [360, 96, 64], [428, 56, 46], [478, 88, 74], [556, 70, 90]].map(([x, h, w]) => (
      <g key={x}>
        <rect x={x} y={170 - h} width={w} height={h} />
        {Array.from({ length: 6 }, (_, i) => (
          <rect key={i} x={x + 8 + (i % 3) * 13} y={180 - h + Math.floor(i / 3) * 18} width="6" height="8" fill={night ? '#ffd97a' : '#c9d8e6'} />
        ))}
      </g>
    ))}
  </g>
);

export function Art({ id, t }: { id: ArtId; t: number }) {
  const [a, b] = sky(t);
  const night = t >= 1080;
  const Sky = (
    <>
      <defs>
        <linearGradient id={`gb-sky-${id}-${Math.floor(t)}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={a} />
          <stop offset="1" stop-color={b} />
        </linearGradient>
      </defs>
      <rect width="640" height="240" fill={`url(#gb-sky-${id}-${Math.floor(t)})`} />
    </>
  );
  const wall = (c: string, holes: ComponentChildren) => (
    <>
      {holes}
      <path d="M0 0H640V240H0Z M70 34H290V150H70Z M350 34H570V150H350Z" fill-rule="evenodd" fill={c} />
      <path d="M180 34V150M460 34V150" stroke="#ffffff" stroke-width="4" />
    </>
  );
  const body: Record<ArtId, ComponentChildren> = {
    room: (
      <>
        <path d="M0 0H640V240H0Z M400 30H560V140H400Z" fill-rule="evenodd" fill="#d9cdbf" />
        <path d="M480 30V140" stroke="#fff" stroke-width="4" />
        <path d="M380 22H430V160H385Z M530 22H582V160H575Z" fill="#8fa6a0" />
        <rect x="40" y="150" width="300" height="70" rx="10" fill="#7a5c48" />
        <rect x="46" y="130" width="288" height="60" rx="18" fill="#e9eef5" />
        <path d="M120 140H334V200H120Z" fill="#5d7ea8" />
        <rect x="56" y="122" width="70" height="34" rx="14" fill="#fff" />
        <rect x="362" y="176" width="54" height="50" rx="4" fill="#94725a" />
        <rect class="gb-buzz" x="376" y="160" width="26" height="14" rx="3" fill="#20242e" />
        <rect x="379" y="163" width="20" height="8" fill="#7fe3c4" />
      </>
    ),
    platform: (
      <>
        <City night={night} />
        <rect y="170" width="640" height="70" fill="#b7b9bd" />
        <rect y="176" width="640" height="8" fill="#e6b800" />
        <rect y="0" width="640" height="22" fill="#4a5260" />
        <rect x="190" y="30" width="260" height="46" rx="4" fill="#11151d" />
        <text x="320" y="59" text-anchor="middle" font-size="19" font-weight="700" fill="#ffb347">遅延 およそ 20 分</text>
        {[60, 130, 210, 300, 380, 470, 560].map((x, i) => (
          <Person key={x} x={x} y={132 + (i % 2) * 8} s={0.95} c={['#39465e', '#6b5a72', '#2f4f4a', '#4b4b55', '#735a46', '#354a6b', '#50565f'][i]} />
        ))}
      </>
    ),
    train: (
      <>
        <g class="gb-run"><City night={night} /><g transform="translate(640 0)"><City night={night} /></g></g>
        {wall('#c9ced6', null)}
        <rect y="6" width="640" height="8" fill="#8b95a3" />
        {[60, 150, 240, 330, 420, 510, 600].map((x) => (
          <g key={x}><path d={`M${x} 12V52`} stroke="#6b7583" stroke-width="4" /><circle cx={x} cy="62" r="10" fill="none" stroke="#f4f6f9" stroke-width="5" /></g>
        ))}
        {[20, 90, 160, 235, 305, 380, 450, 525, 600].map((x, i) => (
          <Person key={x} x={x} y={118 + (i % 3) * 10} s={1.45} c={['#2f3a50', '#5c4a66', '#30504a', '#4a4a54', '#6e5642', '#33476a', '#565c66', '#3c3550', '#44524a'][i]} hair={i % 3 ? '#2b2b33' : '#5a4636'} />
        ))}
      </>
    ),
    gate: (
      <>
        <rect width="640" height="240" fill="#e4e8ec" />
        <rect y="186" width="640" height="54" fill="#c3c9d1" />
        <rect x="230" y="20" width="180" height="44" rx="6" fill="#24405c" />
        <text x="320" y="49" text-anchor="middle" font-size="19" font-weight="700" fill="#fff">9F 受付・入館</text>
        {[110, 250, 390, 530].map((x, i) => (
          <g key={x}><rect x={x - 14} y="122" width="28" height="86" rx="6" fill="#5b6775" /><rect x={x - 8} y="130" width="16" height="8" rx="2" fill={i === 1 ? '#5be0a0' : '#8fb7d9'} /></g>
        ))}
        <path d="M264 150H330M404 150H470M124 150H190" stroke="#9fb6c9" stroke-width="10" />
        <Person x={330} y={116} s={1.2} c="#39465e" />
        <path d="M322 146L330 172L338 146" stroke="#d9534a" stroke-width="3" fill="none" />
        <rect x="321" y="170" width="18" height="22" rx="2" fill="#fff" stroke="#d9534a" stroke-width="2" />
      </>
    ),
    desk: (
      <>
        <City night={night} />
        {wall('#dfe3e8', null)}
        <rect y="186" width="640" height="54" fill="#b79a7c" />
        <rect x="230" y="96" width="180" height="104" rx="8" fill="#20242e" />
        <rect x="238" y="104" width="164" height="86" fill="#17324a" />
        <path d="M248 118H330M248 130H372M248 142H312M248 154H350M248 166H300" stroke="#7fd4c1" stroke-width="4" />
        <rect x="210" y="200" width="220" height="12" rx="4" fill="#3b414d" />
        <path d="M470 176H498V204H470Z M498 182Q512 190 498 198" fill="#fff" stroke="#c7ccd4" stroke-width="3" />
        <path class="gb-steam" d="M478 168Q474 160 480 152M490 168Q486 160 492 152" stroke="#fff" stroke-width="3" fill="none" />
        <rect x="120" y="180" width="34" height="34" fill="#ffe27a" transform="rotate(-6 137 197)" />
      </>
    ),
    meeting: (
      <>
        <rect width="640" height="240" fill="#dde4ea" />
        <rect x="190" y="18" width="260" height="96" rx="6" fill="#fff" stroke="#9aa7b5" stroke-width="4" />
        <path d="M210 40H330M210 58H400M210 76H290" stroke="#6c7c8d" stroke-width="5" />
        <rect x="350" y="74" width="80" height="24" rx="4" fill="#f3c04c" />
        {[90, 200, 320, 440, 550].map((x, i) => (
          <Person key={x} x={x} y={124} s={1.05} c={['#5c4a66', '#30504a', '#24405c', '#6e5642', '#4a4a54'][i]} />
        ))}
        <path d="M30 180H610L640 240H0Z" fill="#a98b6d" />
      </>
    ),
    lunch: (
      <>
        <rect width="640" height="240" fill="#f1e6d6" />
        <path d="M0 190H640V240H0Z" fill="#c69c6d" />
        <rect x="170" y="150" width="300" height="60" rx="12" fill="#7d3b32" />
        <ellipse cx="250" cy="172" rx="56" ry="24" fill="#fff" /><ellipse cx="250" cy="168" rx="42" ry="16" fill="#c9772e" />
        <ellipse cx="250" cy="162" rx="26" ry="9" fill="#fffaf0" />
        <circle cx="370" cy="172" r="28" fill="#2f3b46" /><circle cx="370" cy="170" r="20" fill="#c98b4a" />
        <path d="M420 200L456 156M428 202L464 160" stroke="#e3c79e" stroke-width="5" />
        <path class="gb-steam" d="M240 140Q234 126 244 114M262 140Q256 126 266 114" stroke="#fff" stroke-width="5" fill="none" />
      </>
    ),
    night: (
      <>
        <City night />
        <circle cx="560" cy="46" r="20" fill="#f6e7b0" />
        <rect y="170" width="640" height="70" fill="#141a2c" />
        <path d="M320 92V200" stroke="#4d5772" stroke-width="6" /><circle cx="320" cy="88" r="12" fill="#ffe7a0" />
        <path d="M320 92L250 220H390Z" fill="#ffe7a0" opacity=".18" />
        <Person x={330} y={140} s={0.9} c="#2f3a50" />
      </>
    ),
    home: (
      <>
        <path d="M0 0H640V240H0Z M60 30H220V136H60Z" fill-rule="evenodd" fill="#e8ddcf" />
        <path d="M140 30V136" stroke="#fff" stroke-width="4" />
        <rect y="190" width="640" height="50" fill="#b08a66" />
        <rect x="280" y="86" width="180" height="108" rx="8" fill="#20242e" /><rect x="288" y="94" width="164" height="90" fill="#2a2f3d" />
        <rect x="306" y="118" width="128" height="40" rx="4" fill="#fff" /><path d="M318 132H420M318 144H380" stroke="#c0392b" stroke-width="5" />
        <path d="M500 160H528V192H500Z M528 168Q542 176 528 184" fill="#fff" stroke="#c7ccd4" stroke-width="3" />
        <path d="M560 190V120M560 140Q530 130 536 100Q560 106 560 140Q584 124 592 96Q566 100 560 130" fill="#5f9468" stroke="#5f9468" stroke-width="4" />
        <rect x="544" y="178" width="34" height="22" fill="#b5553c" />
      </>
    ),
  };
  return (
    <svg class="gb-art" viewBox="0 0 640 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {Sky}
      {body[id]}
    </svg>
  );
}
