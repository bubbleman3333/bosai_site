/**
 * 印刷物（席次表・座席表・席札・エスコートカード・受付名簿）。すべて mm 指定で、画面のプレビューと印刷で同じものを使う。
 * 紙は白・文字は黒（ダークモードでも変えない）。広告や操作部品は入れない。
 */
import type { ComponentChildren } from 'preact';
import { buildLayout, type Layout, type TableGeo } from '../lib/venue.ts';
import { fitText } from '../lib/fit.ts';
import { CARD_SPECS, FORMATS, MAP_PAPERS, A4P, impose, paginate, perSheet } from '../lib/paper.ts';
import { FONT_STACK, templateById, type Template } from '../lib/templates.ts';
import { gyouOf, sortByKana } from '../lib/kana.ts';
import { attending } from '../lib/autoseat.ts';
import { AGE_LABEL, type Guest, type SekijiEvent } from '../lib/types.ts';
import type { PrintKind } from '../tabs.ts';
import { Ornament } from './Ornament.tsx';

export function pageCss(ev: SekijiEvent, kind: PrintKind): string {
  if (kind === 'sekiji') return FORMATS[ev.print.format].pageCss;
  if (kind === 'zaseki') return MAP_PAPERS[ev.print.mapPaper].pageCss;
  return 'A4 portrait';
}

const WD = ['日', '月', '火', '水', '木', '金', '土'];
export function fmtDate(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${Number(m[1])}年${Number(m[2])}月${Number(m[3])}日（${WD[d.getDay()]}）`;
}

type Theme = { t: Template; accent: string; scale: number };
function theme(ev: SekijiEvent): Theme {
  const t = templateById(ev.design.template);
  return { t, accent: ev.design.accent || t.accent, scale: ev.design.scale };
}
const vars = (th: Theme) => ({
  '--p-ink': th.t.ink,
  '--p-accent': th.accent,
  '--p-line': th.t.line,
  '--p-paper': th.t.paper,
  '--p-font': FONT_STACK[th.t.font],
});

function Page(p: { w: number; h: number; th: Theme; children: ComponentChildren; label: string; ox?: number; oy?: number }) {
  return (
    <section class="page" style={{ width: `${p.w}mm`, height: `${p.h}mm`, ...vars(p.th) }} data-w={p.w} data-h={p.h} aria-label={p.label}>
      <div class="page-in" style={{ transform: p.ox || p.oy ? `translate(${p.ox ?? 0}mm, ${p.oy ?? 0}mm)` : undefined }}>
        {p.children}
      </div>
    </section>
  );
}

/** mm で置く箱 */
function Box(p: { x: number; y: number; w: number; h: number; children?: ComponentChildren; class?: string; style?: Record<string, string | number> }) {
  return (
    <div class={`box ${p.class ?? ''}`} style={{ left: `${p.x}mm`, top: `${p.y}mm`, width: `${p.w}mm`, height: `${p.h}mm`, ...p.style }}>
      {p.children}
    </div>
  );
}

/** 肩書き＋名前（幅に合わせて自動で小さく） */
function Entry(p: { g: Guest; w: number; nameMm: number; titleMm: number; showTitle: boolean; showHonor: boolean; vertical: boolean }) {
  const nm = p.g.name;
  const name = fitText(nm, p.w - (p.showHonor && p.g.honor ? p.nameMm * 0.75 * (p.g.honor.length + 0.3) : 0), p.nameMm, Math.max(1.8, p.nameMm * 0.55), 1);
  const title = p.showTitle ? fitText(p.g.title, p.w, p.titleMm, Math.max(1.4, p.titleMm * 0.6), 2) : null;
  return (
    <div class={`entry${p.vertical ? ' is-v' : ''}`} data-guest={p.g.name}>
      {title && title.lines.length > 0 && (
        <span class="e-title" style={{ fontSize: `${title.size}mm` }} data-shrunk={title.shrunk ? '1' : undefined}>
          {title.lines.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </span>
      )}
      <span class="e-name" style={{ fontSize: `${name.size}mm` }}>
        {nm}
        {p.showHonor && p.g.honor && (
          <small class="e-honor" style={{ fontSize: `${p.nameMm * 0.7}mm` }}>
            {p.g.honor}
          </small>
        )}
      </span>
    </div>
  );
}

/** 卓の席を 2 つに分ける（左右の列、または上下の段） */
function split(t: TableGeo, axis: 'x' | 'y'): [number[], number[]] {
  const a: number[] = [];
  const b: number[] = [];
  const eps = 0.01;
  t.seats.forEach((s, i) => {
    const d = axis === 'x' ? s.x - t.cx : s.y - t.cy;
    const o = axis === 'x' ? s.y - t.cy : s.x - t.cx;
    if (d < -eps || (Math.abs(d) <= eps && o < 0)) a.push(i);
    else b.push(i);
  });
  const key = (i: number) => (axis === 'x' ? t.seats[i].y : t.seats[i].x);
  a.sort((i, j) => key(i) - key(j));
  b.sort((i, j) => key(i) - key(j));
  return [a, b];
}

/** 席次表の図（卓のブロックを会場の並びどおりに置く） */
function Chart(p: { ev: SekijiEvent; L: Layout; byId: Map<string, Guest>; x: number; y: number; w: number; h: number; th: Theme }) {
  const { ev, L, byId } = p;
  const vertical = ev.print.vertical;
  const rows = [...new Set(L.tables.map((t) => Math.round(t.cy * 100)))].sort((a, b) => a - b);
  const perRow = Math.max(1, ...rows.map((r) => L.tables.filter((t) => Math.round(t.cy * 100) === r).length));
  const takH = L.takasago ? Math.min(16, p.h * 0.1) : 0;
  const bw = p.w / Math.max(perRow, 1);
  const bh = (p.h - takH) / Math.max(rows.length, 1);
  const sc = p.th.scale;
  const wedding = ev.kind === 'wedding';
  // ブロックの x: 会場の座標の比率で（端数の行は真ん中寄せになる）
  const span = L.width;
  return (
    <Box x={p.x} y={p.y} w={p.w} h={p.h} class="chart">
      {L.takasago && (
        <div class="c-takasago" style={{ left: `${p.w * 0.2}mm`, width: `${p.w * 0.6}mm`, height: `${takH * 0.75}mm`, fontSize: `${Math.min(4.2, takH * 0.32) * sc}mm` }}>
          {wedding ? (
            <>
              <span>新郎　{ev.groom || '　　'}</span>
              <span class="c-tk-mark">高砂</span>
              <span>新婦　{ev.bride || '　　'}</span>
            </>
          ) : (
            <span>{ev.groom || 'メインテーブル'}</span>
          )}
        </div>
      )}
      {L.tables.map((t) => {
        const row = rows.indexOf(Math.round(t.cy * 100));
        const cx = (t.cx / span) * p.w;
        const bx = cx - bw / 2;
        const by = takH + row * bh;
        const wide = t.kind === 'rect' && t.w > t.h;
        const axis: 'x' | 'y' = vertical ? (t.kind === 'rect' && t.h > t.w ? 'x' : 'y') : wide ? 'y' : 'x';
        const [a, b] = split(t, axis);
        const ids = ev.seats[t.index] ?? [];
        const guestsOf = (list: number[]) => list.map((k) => byId.get(ids[k] ?? '')).filter((g): g is Guest => !!g);
        const ga = guestsOf(a);
        const gb = guestsOf(b);
        const pad = Math.min(2.5, bw * 0.04);
        const markW = axis === 'x' ? Math.min(bw * 0.24, 22) : bw - pad * 2;
        const markH = axis === 'x' ? Math.min(bh * 0.4, 22) : Math.min(bh * 0.16, 9);
        if (axis === 'x') {
          // 左右の列
          const colW = (bw - markW - pad * 4) / 2;
          const n = Math.max(a.length, b.length, 1);
          const entryH = (bh - pad * 2) / n;
          const nameMm = Math.min(4.2, entryH * (vertical ? 0.3 : 0.42), colW / 4.5) * sc;
          const titleMm = Math.min(2.6, entryH * 0.26, colW / 7) * sc;
          return (
            <div key={t.index} class="c-table lr" style={{ left: `${bx}mm`, top: `${by}mm`, width: `${bw}mm`, height: `${bh}mm` }} data-table={t.name}>
              <div class="c-col left" style={{ left: `${pad}mm`, width: `${colW}mm`, top: `${pad}mm`, height: `${bh - pad * 2}mm` }}>
                {ga.map((g) => (
                  <Entry key={g.id} g={g} w={colW} nameMm={nameMm} titleMm={titleMm} showTitle={ev.print.showTitle} showHonor={ev.print.showHonor} vertical={false} />
                ))}
              </div>
              <div class={`c-mark kind-${t.kind}`} style={{ left: `${(bw - markW) / 2}mm`, top: `${(bh - markH) / 2}mm`, width: `${markW}mm`, height: `${markH}mm`, fontSize: `${Math.min(markH * 0.42, 7) * sc}mm` }}>
                {t.name}
              </div>
              <div class="c-col right" style={{ left: `${bw - pad - colW}mm`, width: `${colW}mm`, top: `${pad}mm`, height: `${bh - pad * 2}mm` }}>
                {gb.map((g) => (
                  <Entry key={g.id} g={g} w={colW} nameMm={nameMm} titleMm={titleMm} showTitle={ev.print.showTitle} showHonor={ev.print.showHonor} vertical={false} />
                ))}
              </div>
            </div>
          );
        }
        // 上下の段
        const rowH = (bh - markH - pad * 4) / 2;
        const n = Math.max(a.length, b.length, 1);
        const entryW = (bw - pad * 2) / n;
        const nameMm = (vertical ? Math.min(4.2, entryW * 0.42, rowH / 6) : Math.min(4, rowH * 0.36, entryW / 4.2)) * sc;
        const titleMm = (vertical ? Math.min(2.6, entryW * 0.26, rowH / 9) : Math.min(2.4, rowH * 0.22, entryW / 6.5)) * sc;
        const ew = vertical ? rowH : entryW;
        return (
          <div key={t.index} class={`c-table tb${vertical ? ' is-v' : ''}`} style={{ left: `${bx}mm`, top: `${by}mm`, width: `${bw}mm`, height: `${bh}mm` }} data-table={t.name}>
            <div class="c-row top" style={{ left: `${pad}mm`, width: `${bw - pad * 2}mm`, top: `${pad}mm`, height: `${rowH}mm` }}>
              {ga.map((g) => (
                <Entry key={g.id} g={g} w={ew} nameMm={nameMm} titleMm={titleMm} showTitle={ev.print.showTitle} showHonor={ev.print.showHonor} vertical={vertical} />
              ))}
            </div>
            <div class={`c-mark kind-${t.kind === 'round' ? 'round' : 'rect'}`} style={{ left: `${pad}mm`, top: `${(bh - markH) / 2}mm`, width: `${markW}mm`, height: `${markH}mm`, fontSize: `${Math.min(markH * 0.55, 6) * sc}mm` }}>
              {t.name}
            </div>
            <div class="c-row bottom" style={{ left: `${pad}mm`, width: `${bw - pad * 2}mm`, top: `${bh - pad - rowH}mm`, height: `${rowH}mm` }}>
              {gb.map((g) => (
                <Entry key={g.id} g={g} w={ew} nameMm={nameMm} titleMm={titleMm} showTitle={ev.print.showTitle} showHonor={ev.print.showHonor} vertical={vertical} />
              ))}
            </div>
          </div>
        );
      })}
    </Box>
  );
}

function Cover(p: { ev: SekijiEvent; th: Theme; x: number; y: number; w: number; h: number }) {
  const { ev, th } = p;
  const v = ev.print.vertical;
  const wedding = ev.kind === 'wedding';
  const heading = ev.heading || th.t.heading;
  const sz = Math.min(p.w, p.h) / 100;
  return (
    <Box x={p.x} y={p.y} w={p.w} h={p.h} class={`cover${v ? ' is-v' : ''}`}>
      <Ornament kind={th.t.ornament} w={p.w} h={p.h} color={th.accent} />
      <div class="cover-in" style={{ fontSize: `${4 * sz * th.scale}mm` }}>
        <p class="cv-heading" style={{ fontSize: `${(heading.length > 10 ? 7 : 10) * sz * th.scale}mm` }}>
          {heading}
        </p>
        {wedding ? (
          <p class="cv-names" style={{ fontSize: `${6.5 * sz * th.scale}mm` }}>
            <span>{ev.groom || '新郎'}</span>
            <span class="cv-amp">{v ? '・' : '&'}</span>
            <span>{ev.bride || '新婦'}</span>
          </p>
        ) : (
          (ev.groom || ev.label) && (
            <p class="cv-names" style={{ fontSize: `${6 * sz * th.scale}mm` }}>
              {ev.groom || ev.label}
            </p>
          )
        )}
        {ev.date && <p class="cv-date">{fmtDate(ev.date)}</p>}
        {ev.place && <p class="cv-place">{ev.place}</p>}
      </div>
    </Box>
  );
}

function Greeting(p: { ev: SekijiEvent; th: Theme; x: number; y: number; w: number; h: number }) {
  const { ev } = p;
  const v = ev.print.vertical;
  const lines = ev.greeting.split('\n');
  const chars = Math.max(20, [...ev.greeting].length + lines.length * 4);
  // 面積から文字の大きさを決め、行は枠の中で折り返す
  const fs = Math.min(4.2, Math.sqrt(((p.w - 6) * (p.h - 24)) / (chars * 2.1))) * p.th.scale;
  const sign = ev.kind === 'wedding' ? [ev.groom, ev.bride].filter(Boolean).join('・') : ev.groom;
  return (
    <Box x={p.x} y={p.y} w={p.w} h={p.h} class={`greeting${v ? ' is-v' : ''}`}>
      <div class="gr-in" style={{ fontSize: `${Math.max(fs, 2)}mm` }} data-testid="greeting">
        {lines.map((l, i) => (
          <p key={i}>{l || ' '}</p>
        ))}
        {sign && <p class="gr-sign">{sign}</p>}
      </div>
    </Box>
  );
}

function Profile(p: { ev: SekijiEvent; th: Theme; x: number; y: number; w: number; h: number }) {
  const { ev } = p;
  const items = [
    { who: '新郎', name: ev.groom, text: ev.profileGroom },
    { who: '新婦', name: ev.bride, text: ev.profileBride },
  ];
  const fs = Math.min(3.4, p.w / 26) * p.th.scale;
  return (
    <Box x={p.x} y={p.y} w={p.w} h={p.h} class="profile">
      <p class="pf-h" style={{ fontSize: `${fs * 1.5}mm` }}>
        Profile
      </p>
      <div class="pf-grid" style={{ fontSize: `${fs}mm` }}>
        {items.map((it) => (
          <div class="pf-item" key={it.who}>
            <p class="pf-name">
              <small>{it.who}</small> {it.name}
            </p>
            {(it.text || '').split('\n').map((l, i) => (
              <p key={i}>{l || ' '}</p>
            ))}
            {!it.text && <p class="pf-blank">（手書きの欄）</p>}
          </div>
        ))}
      </div>
    </Box>
  );
}

function FoldMarks({ w, h }: { w: number; h: number }) {
  return (
    <>
      <span class="fold-mark" style={{ left: `${w / 2}mm`, top: '0mm' }} />
      <span class="fold-mark" style={{ left: `${w / 2}mm`, top: `${h - 4}mm` }} />
    </>
  );
}

function SekijiSheets({ ev, th }: { ev: SekijiEvent; th: Theme }) {
  const f = FORMATS[ev.print.format];
  const { w, h } = f.paper;
  const L = buildLayout(ev.venue);
  const byId = new Map(ev.guests.map((g) => [g.id, g]));
  const m = f.paper.w > 300 ? 12 : 9;
  const half = w / 2;
  const greetW = ev.print.greeting ? (ev.print.vertical ? w * 0.16 : w * 0.2) : 0;
  const ox = ev.print.offsetX;
  const oy = ev.print.offsetY;
  if (f.folded) {
    const inside = (
      <Page w={w} h={h} th={th} label="席次表（内側）" key="in" ox={ox} oy={oy}>
        <Ornament kind={th.t.ornament === 'mizuhiki' ? 'line' : th.t.ornament} w={w} h={h} color={th.accent} />
        {ev.print.greeting && <Greeting ev={ev} th={th} x={m} y={m + 6} w={greetW - 4} h={h - m * 2 - 6} />}
        <Chart ev={ev} L={L} byId={byId} th={th} x={m + greetW} y={m + 4} w={w - m * 2 - greetW} h={h - m * 2 - 4} />
        <FoldMarks w={w} h={h} />
      </Page>
    );
    if (!ev.print.cover) return inside;
    return (
      <>
        <Page w={w} h={h} th={th} label="席次表（外側・表紙）" key="out" ox={ox} oy={oy}>
          {ev.print.profile && ev.kind === 'wedding' ? <Profile ev={ev} th={th} x={m} y={m} w={half - m * 2} h={h - m * 2} /> : <Box x={m} y={m} w={half - m * 2} h={h - m * 2} class="back" />}
          <Cover ev={ev} th={th} x={half} y={0} w={half} h={h} />
          <FoldMarks w={w} h={h} />
        </Page>
        {inside}
      </>
    );
  }
  // 1 枚もの: 上に見出し、左にあいさつ
  const headH = ev.print.cover ? 20 : 0;
  return (
    <Page w={w} h={h} th={th} label="席次表" ox={ox} oy={oy}>
      <Ornament kind={th.t.ornament} w={w} h={h} color={th.accent} />
      {ev.print.cover && (
        <Box x={m} y={m} w={w - m * 2} h={headH} class="one-head">
          <span class="oh-heading">{ev.heading || th.t.heading}</span>
          <span class="oh-names">{ev.kind === 'wedding' ? `${ev.groom || '新郎'} ・ ${ev.bride || '新婦'}` : ev.groom || ev.label}</span>
          <span class="oh-date">
            {fmtDate(ev.date)} {ev.place}
          </span>
        </Box>
      )}
      {ev.print.greeting && <Greeting ev={ev} th={th} x={m} y={m + headH + 2} w={greetW - 4} h={h - m * 2 - headH - 2} />}
      <Chart ev={ev} L={L} byId={byId} th={th} x={m + greetW} y={m + headH + 2} w={w - m * 2 - greetW} h={h - m * 2 - headH - 2} />
    </Page>
  );
}

/** 座席表（会場の図にそのまま名前を書く。会議・宴会向け） */
function ZasekiSheet({ ev, th }: { ev: SekijiEvent; th: Theme }) {
  const P = MAP_PAPERS[ev.print.mapPaper].paper;
  const L = buildLayout(ev.venue);
  const byId = new Map(ev.guests.map((g) => [g.id, g]));
  const m = 10;
  const headH = 14;
  const aw = P.w - m * 2;
  const ah = P.h - m * 2 - headH;
  const s = Math.min(aw / L.width, ah / L.height);
  const ox = m + (aw - L.width * s) / 2;
  const oy = m + headH + (ah - L.height * s) / 2;
  // 席どうしの間隔（mm）から文字の幅を決める
  let gap = Infinity;
  for (const t of L.tables)
    for (let i = 0; i < t.seats.length; i++)
      for (let j = i + 1; j < t.seats.length; j++) gap = Math.min(gap, Math.hypot(t.seats[i].x - t.seats[j].x, t.seats[i].y - t.seats[j].y));
  const cell = Math.max(8, Math.min(30, (Number.isFinite(gap) ? gap : 1) * s * 0.98));
  return (
    <Page w={P.w} h={P.h} th={th} label="座席表" ox={ev.print.offsetX} oy={ev.print.offsetY}>
      <Box x={m} y={m} w={aw} h={headH - 2} class="one-head">
        <span class="oh-heading">{ev.heading || '座席表'}</span>
        <span class="oh-names">{ev.kind === 'wedding' ? `${ev.groom} ・ ${ev.bride}` : ev.groom || ev.label}</span>
        <span class="oh-date">
          {fmtDate(ev.date)} {ev.place}
        </span>
      </Box>
      <Box x={0} y={0} w={P.w} h={P.h} class="zaseki">
        {L.takasago && (
          <div class="z-main" style={{ left: `${ox + (L.takasago.cx - L.takasago.w / 2) * s}mm`, top: `${oy + (L.takasago.cy - L.takasago.h / 2) * s}mm`, width: `${L.takasago.w * s}mm`, height: `${L.takasago.h * s}mm` }}>
            {ev.kind === 'wedding' ? `高砂　${ev.groom}・${ev.bride}` : 'メインテーブル'}
          </div>
        )}
        <div class="z-door" style={{ left: `${ox + (L.width / 2) * s - 8}mm`, top: `${P.h - m - 4}mm` }}>
          入口
        </div>
        {L.tables.map((t) => (
          <div key={t.index}>
            <div class={`z-table kind-${t.kind}`} style={{ left: `${ox + (t.cx - t.w / 2) * s}mm`, top: `${oy + (t.cy - t.h / 2) * s}mm`, width: `${t.w * s}mm`, height: `${t.h * s}mm`, fontSize: `${Math.min(6, t.h * s * 0.3)}mm` }}>
              {t.kind !== 'u' && t.name}
            </div>
            {t.seats.map((st, k) => {
              const g = byId.get(ev.seats[t.index]?.[k] ?? '');
              const nf = fitText(g?.name ?? '', cell, Math.min(4, cell / 3) * th.scale, 1.6, 1);
              const tf = g && ev.print.showTitle ? fitText(g.title, cell, Math.min(2.4, cell / 5) * th.scale, 1.2, 1) : null;
              return (
                <div key={k} class={`z-seat${g ? '' : ' empty'}`} style={{ left: `${ox + st.x * s - cell / 2}mm`, top: `${oy + st.y * s - cell * 0.28}mm`, width: `${cell}mm`, height: `${cell * 0.56}mm` }} data-guest={g?.name}>
                  {tf && tf.lines.length > 0 && <span class="z-title" style={{ fontSize: `${tf.size}mm` }}>{tf.lines[0]}</span>}
                  <span class="z-name" style={{ fontSize: `${nf.size}mm` }}>
                    {g?.name ?? ''}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </Box>
    </Page>
  );
}

type CardItem = { g: Guest; table: string };

function CardSheets({ ev, th, escort }: { ev: SekijiEvent; th: Theme; escort: boolean }) {
  const spec = CARD_SPECS[escort ? ev.print.escortKind : ev.print.card];
  const L = buildLayout(ev.venue);
  const tableOf = new Map<string, string>();
  ev.seats.forEach((r, t) => r.forEach((id) => id && tableOf.set(id, L.tables[t]?.name ?? '')));
  // 卓の順（上座から）→ 卓の中の席の順
  const items: CardItem[] = [];
  const byId = new Map(ev.guests.map((g) => [g.id, g]));
  const tables = L.tables.slice().sort((a, b) => a.index - b.index);
  for (const t of tables) {
    const order = t.seats.map((s, k) => ({ k, r: s.rank })).sort((a, b) => a.r - b.r);
    for (const { k } of order) {
      const g = byId.get(ev.seats[t.index]?.[k] ?? '');
      if (g) items.push({ g, table: t.name });
    }
  }
  // エスコートカードは五十音順（受付の近くで探しやすい）
  if (escort) {
    const order = new Map(sortByKana(items.map((i) => i.g)).map((g, i) => [g.id, i]));
    items.sort((a, b) => order.get(a.g.id)! - order.get(b.g.id)!);
  }
  // 席の無い出席者も最後に
  for (const g of attending(ev.guests)) if (!tableOf.has(g.id)) items.push({ g, table: '' });
  const pages = paginate(items, perSheet(spec));
  const cells = impose(spec, ev.print.offsetX, ev.print.offsetY);
  const v = ev.print.vertical;
  const { w: cw, h: ch } = spec.card;
  return (
    <>
      {pages.map((pg, pi) => (
        <Page w={A4P.w} h={A4P.h} th={th} label={`${escort ? 'エスコートカード' : '席札'} ${pi + 1} 枚目`} key={pi}>
          {cells.map((c, i) => {
            const it = pg[i];
            return (
              <div key={i} class={`card-cell${spec.tent ? ' tent' : ''}`} style={{ left: `${c.x}mm`, top: `${c.y}mm`, width: `${c.w}mm`, height: `${c.h}mm` }} data-cell={i}>
                {spec.tent && <span class="fold-line" style={{ top: `${ch}mm` }} />}
                {it && spec.tent && (
                  <div class="card-face back" style={{ height: `${ch}mm` }}>
                    <CardFace it={it} th={th} w={cw} h={ch} escort={escort} message ev={ev} vertical={false} />
                  </div>
                )}
                {it && (
                  <div class="card-face front" style={{ top: spec.tent ? `${ch}mm` : '0mm', height: `${ch}mm` }}>
                    <CardFace it={it} th={th} w={cw} h={ch} escort={escort} ev={ev} vertical={v} />
                  </div>
                )}
              </div>
            );
          })}
        </Page>
      ))}
    </>
  );
}

function CardFace(p: { it: CardItem; th: Theme; w: number; h: number; escort: boolean; ev: SekijiEvent; message?: boolean; vertical: boolean }) {
  const { it, th, w, h, ev } = p;
  const sc = th.scale;
  if (p.message) {
    const msg = ev.print.cardMessage;
    const f = fitText(msg, w - 12, 3.2 * sc, 2, 2);
    return (
      <div class="cf message">
        <Ornament kind={th.t.ornament === 'kikko' || th.t.ornament === 'mizuhiki' ? 'line' : th.t.ornament} w={w} h={h} color={th.accent} />
        <p style={{ fontSize: `${f.size}mm` }}>
          {f.lines.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </p>
      </div>
    );
  }
  const honor = ev.print.showHonor && it.g.honor ? it.g.honor : '';
  if (p.vertical && !p.escort) {
    const nf = fitText(it.g.name, h - 14, Math.min(9, w / 6) * sc, 3, 1);
    const tf = ev.print.showTitle ? fitText(it.g.title, h - 14, 3 * sc, 1.6, 1) : null;
    return (
      <div class="cf v">
        <Ornament kind={th.t.ornament} w={w} h={h} color={th.accent} />
        {tf && tf.lines[0] && <span class="cf-title" style={{ fontSize: `${tf.size}mm` }}>{tf.lines[0]}</span>}
        <span class="cf-name" style={{ fontSize: `${nf.size}mm` }}>
          {it.g.name}
          {honor && <small style={{ fontSize: `${nf.size * 0.6}mm` }}>{honor}</small>}
        </span>
      </div>
    );
  }
  const nf = fitText(it.g.name, w - 16 - (honor ? 6 : 0), (p.escort ? 6 : 7.5) * sc, 3, 1);
  const tf = ev.print.showTitle && !p.escort ? fitText(it.g.title, w - 14, 2.8 * sc, 1.5, 1) : null;
  return (
    <div class={`cf${p.escort ? ' escort' : ''}`}>
      <Ornament kind={th.t.ornament} w={w} h={h} color={th.accent} />
      {p.escort && <span class="cf-lead">{ev.kind === 'wedding' ? 'お席のご案内' : 'お席'}</span>}
      {tf && tf.lines[0] && <span class="cf-title" style={{ fontSize: `${tf.size}mm` }}>{tf.lines[0]}</span>}
      <span class="cf-name" style={{ fontSize: `${nf.size}mm` }}>
        {it.g.name}
        {honor && <small style={{ fontSize: `${nf.size * 0.6}mm` }}> {honor}</small>}
      </span>
      {p.escort && (
        <span class="cf-table" style={{ fontSize: `${4.2 * sc}mm` }}>
          {it.table ? `${it.table} テーブル` : 'お席は受付でご案内します'}
        </span>
      )}
    </div>
  );
}

type MeiboRow = { kind: 'head'; text: string } | { kind: 'g'; g: Guest; table: string; no: number };

export function meiboRows(ev: SekijiEvent): MeiboRow[] {
  const L = buildLayout(ev.venue);
  const tableOf = new Map<string, { name: string; t: number; r: number }>();
  ev.seats.forEach((row, t) => row.forEach((id, k) => id && tableOf.set(id, { name: L.tables[t]?.name ?? '', t, r: L.tables[t]?.seats[k]?.rank ?? 0 })));
  const list = attending(ev.guests);
  const out: MeiboRow[] = [];
  let no = 0;
  if (ev.print.meiboSort === 'kana') {
    let cur = '';
    for (const g of sortByKana(list)) {
      const gy = gyouOf(g.yomi || g.name);
      if (gy !== cur) {
        out.push({ kind: 'head', text: gy });
        cur = gy;
      }
      out.push({ kind: 'g', g, table: tableOf.get(g.id)?.name ?? '', no: ++no });
    }
  } else {
    const sorted = list.slice().sort((a, b) => {
      const ta = tableOf.get(a.id);
      const tb = tableOf.get(b.id);
      return (ta?.t ?? 1e9) - (tb?.t ?? 1e9) || (ta?.r ?? 0) - (tb?.r ?? 0);
    });
    let cur = '\u0000';
    for (const g of sorted) {
      const t = tableOf.get(g.id)?.name ?? '';
      if (t !== cur) {
        out.push({ kind: 'head', text: t ? `${t} 卓` : '席未定' });
        cur = t;
      }
      out.push({ kind: 'g', g, table: t, no: ++no });
    }
  }
  return out;
}

const MEIBO_PER_PAGE = 30;

function MeiboSheets({ ev, th }: { ev: SekijiEvent; th: Theme }) {
  const rows = meiboRows(ev);
  const pages = paginate(rows, MEIBO_PER_PAGE);
  const wedding = ev.kind === 'wedding';
  return (
    <>
      {pages.map((pg, pi) => (
        <Page w={A4P.w} h={A4P.h} th={{ ...th, t: { ...th.t, paper: '#ffffff' } }} label={`受付名簿 ${pi + 1} 枚目`} key={pi}>
          <Box x={12} y={10} w={186} h={277} class="meibo">
            <div class="mb-head">
              <strong>受付名簿</strong>
              <span>
                {ev.label} {fmtDate(ev.date)}
              </span>
              <span>
                {ev.print.meiboSort === 'kana' ? '五十音順' : 'テーブル順'}・{pi + 1}/{pages.length}
              </span>
            </div>
            <table>
              <thead>
                <tr>
                  <th class="mb-check">受付</th>
                  <th>氏名</th>
                  <th>よみ</th>
                  {wedding && <th>側</th>}
                  <th>グループ</th>
                  <th>卓</th>
                  <th>区分</th>
                  <th>アレルギー・メモ</th>
                  <th>引出物</th>
                </tr>
              </thead>
              <tbody>
                {pg.map((r, i) =>
                  r.kind === 'head' ? (
                    <tr key={i} class="mb-gyou">
                      <th colSpan={wedding ? 9 : 8}>{r.text}</th>
                    </tr>
                  ) : (
                    <tr key={i} data-guest={r.g.name}>
                      <td class="mb-check">☐</td>
                      <td class="mb-name">
                        {r.g.name} <small>{r.g.honor}</small>
                      </td>
                      <td class="mb-yomi">{r.g.yomi}</td>
                      {wedding && <td>{r.g.side === 'groom' ? '新郎' : r.g.side === 'bride' ? '新婦' : ''}</td>}
                      <td>{r.g.group}</td>
                      <td class="mb-table">{r.table}</td>
                      <td>{r.g.age === 'adult' ? '' : AGE_LABEL[r.g.age]}</td>
                      <td>{[r.g.allergy, r.g.note, r.g.rsvp === 'pending' ? '（出欠未定）' : ''].filter(Boolean).join('／')}</td>
                      <td>{r.g.gift}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </Box>
        </Page>
      ))}
    </>
  );
}

export function PrintDoc({ ev, kind }: { ev: SekijiEvent; kind: PrintKind }) {
  const th = theme(ev);
  return (
    <div class={`print-doc kind-${kind}`} data-kind={kind}>
      {kind === 'sekiji' && <SekijiSheets ev={ev} th={th} />}
      {kind === 'zaseki' && <ZasekiSheet ev={ev} th={th} />}
      {kind === 'card' && <CardSheets ev={ev} th={th} escort={false} />}
      {kind === 'escort' && <CardSheets ev={ev} th={th} escort />}
      {kind === 'meibo' && <MeiboSheets ev={ev} th={th} />}
    </div>
  );
}
