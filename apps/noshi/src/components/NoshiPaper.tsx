/**
 * のし紙 1 枚（紙の大きさの SVG。viewBox は mm）。画面の見本と印刷の両方で使う。
 * 印刷時は .sheet が紙の実寸（--w × --h）になる。ダークモードでも紙は白・文字は黒。広告は入らない。
 */
import { COLORS, type MizuhikiColor, type Musubi } from '../data/scenes.ts';
import { fitSize, layout, nameColumns, units, type Paper } from '../lib/noshigami.ts';
import { INK, Mizuhiki, NoshiMark, USUZUMI, VText } from './draw.tsx';

export type PaperSpec = { omote: string; names: string[]; company: string; musubi: Musubi; color: MizuhikiColor; noshi: boolean; usuzumi: boolean };

function Unit({ w, h, s }: { w: number; h: number; s: PaperSpec }) {
  const L = layout(w, h);
  const ink = s.usuzumi ? USUZUMI : INK;
  const omote = s.omote.trim();
  const omoteSize = fitSize(omote, L.omote.top, L.omote.bottom, L.omote.max);
  // 表書きは範囲の下寄せ（結び目の上に寄せる）にすると落ち着く
  const omoteTop = Math.max(L.omote.top, L.omote.bottom - omoteSize * Array.from(omote).length);
  const cols = nameColumns(L, s.names, s.company);
  const noshiColor = COLORS[s.color].dark;
  return (
    <>
      {L.band !== null && <Mizuhiki x0={0} width={w} cx={w / 2} cy={L.band} k={L.knot} musubi={s.musubi} color={s.color} />}
      {L.band === null && <Mizuhiki x0={w * 0.15} width={w * 0.7} cx={w / 2} cy={L.noshi.y + L.noshi.h + h * 0.012} k={w * 0.5} musubi={s.musubi} color={s.color} band={false} n={3} />}
      {s.noshi && <NoshiMark {...L.noshi} color={noshiColor} />}
      {omote && <VText text={omote} x={w / 2} top={omoteTop} size={omoteSize} fill={ink} weight={600} />}
      {cols.map((c, i) => (
        <VText key={i} text={c.text} x={c.x} top={c.top} size={c.size} fill={ink} weight={c.kind === 'name' ? 600 : 500} />
      ))}
    </>
  );
}

export function NoshiPaper({ paper, spec, label }: { paper: Paper; spec: PaperSpec; label: string }) {
  const us = units(paper);
  return (
    <div class={`sheet paper-${paper.id}`} style={{ '--w': `${paper.w}mm`, '--h': `${paper.h}mm`, '--ratio': `${paper.w} / ${paper.h}` }} data-paper={paper.id} data-w={paper.w} data-h={paper.h}>
      <svg viewBox={`0 0 ${paper.w} ${paper.h}`} role="img" aria-label={label} preserveAspectRatio="xMidYMid meet">
        <rect x="0" y="0" width={paper.w} height={paper.h} fill="#fff" />
        {us.map((u, i) => (
          <g key={i} transform={`translate(${u.x} ${u.y})`}>
            {paper.id === 'tanzaku' && <rect x="0" y="0" width={u.w} height={u.h} fill="none" stroke="#9a9a9a" stroke-width="0.25" stroke-dasharray="2 1.5" data-cut="" />}
            <Unit w={u.w} h={u.h} s={spec} />
          </g>
        ))}
      </svg>
    </div>
  );
}
