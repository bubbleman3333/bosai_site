/**
 * 印刷する紙面（すべて mm で置く）。画面のプレビューと印刷で同じものを使う。
 * 色は印刷のため常に白い紙・黒い文字（ダークモードの影響を受けない）。
 */
import type { ComponentChildren, JSX } from 'preact';

type CSS = { [key: string]: string | number | null | undefined };
import { composeContact, composeSender, splitAddress, type Composed } from '../lib/compose.ts';
import { zipDigits } from '../lib/contacts.ts';
import { emLength, fitLine, fitWeighted, growScale } from '../lib/fit.ts';
import { A4, CARD, CARD_SHEET, MM_PER_PT, backOrder, cellRects, envelopeById, paginate, senderZipBoxes, shift, zipBoxes, type Rect } from '../lib/layout.ts';
import { makeMatrix, qrPath, vcard } from '../lib/qr.ts';
import { FONT_STACK, type CardData, type EnvSettings, type LabelSettings } from '../lib/store.ts';
import type { Contact, Sender } from '../lib/types.ts';
import { segLength, verticalSegments, type KanjiStyle, type NumMode } from '../lib/vertical.ts';

const mm = (n: number) => `${Math.round(n * 100) / 100}mm`;
const pt = (n: number) => `${n}pt`;
const box = (r: Rect): CSS => ({ left: mm(r.x), top: mm(r.y), width: mm(r.w), height: mm(r.h) });

export function Page({ w, h, children, label, testid }: { w: number; h: number; children: ComponentChildren; label?: string; testid?: string }) {
  return (
    <div class="page" role="group" style={{ width: mm(w), height: mm(h) }} data-w={w} data-h={h} aria-label={label} data-testid={testid}>
      {children}
    </div>
  );
}

/** 縦書きの 1 行（数字は漢数字か縦中横） */
export function VLine({ text, mode, style, class: cls, css }: { text: string; mode: NumMode; style: KanjiStyle; class?: string; css?: CSS }) {
  const segs = verticalSegments(text, mode, style);
  return (
    <span class={`vl ${cls ?? ''}`} style={css}>
      {segs.map((s, i) => (s.tcy ? <span key={i} class="tcy">{s.t}</span> : s.t))}
    </span>
  );
}
const vlen = (t: string, mode: NumMode, style: KanjiStyle) => segLength(verticalSegments(t, mode, style));

// ---- 宛名ラベル ----

type LabelItem = { kind: 'to'; c: Contact } | { kind: 'from'; s: Sender };

function LabelCell({ item, r, s }: { item: LabelItem; r: Rect; s: LabelSettings }) {
  const comp: Composed & { tel?: string } = item.kind === 'to' ? composeContact(item.c, { chome: s.chome }) : composeSender(item.s, { chome: s.chome });
  const pad = Math.min(s.padding, r.w / 4, r.h / 4);
  const W = r.w - pad * 2;
  const H = r.h - pad * 2;
  const zipText = comp.zip ? `${s.zipMark ? '〒' : ''}${comp.zip}` : '';
  const tel = item.kind === 'from' && comp.tel ? `TEL ${comp.tel}` : '';
  const font = FONT_STACK[s.font];
  if (!s.vertical) {
    const lines = [
      ...(zipText ? [{ t: zipText, scale: 0.85, cls: 'l-zip' }] : []),
      ...comp.addr.map((t, i) => ({ t: i ? `　${t}` : t, scale: 1, cls: 'l-addr' })),
      ...comp.org.map((t) => ({ t, scale: 1, cls: 'l-org' })),
      ...comp.names.map((t) => ({ t, scale: item.kind === 'to' ? 1.3 : 1.15, cls: 'l-name' })),
      ...(tel ? [{ t: tel, scale: 0.85, cls: 'l-tel' }] : []),
    ];
    const nameScale = item.kind === 'to' ? 1.3 : 1.15;
    const g = growScale(lines.map((l) => ({ len: emLength(l.t), scale: l.scale, grow: l.cls === 'l-name' })), W, H, s.maxPt, nameScale, 2.2, 5, 1.3);
    const base = g.base;
    return (
      <div class="label-in h" style={{ padding: mm(pad), fontFamily: font }}>
        {lines.map((l, i) => (
          <div key={i} class={l.cls} style={{ fontSize: pt(Math.round(base * (l.cls === 'l-name' ? g.scale : l.scale) * 2) / 2) }}>
            {l.t}
          </div>
        ))}
      </div>
    );
  }
  // 縦書き: 郵便番号は右上に横書き、ほかは右から左へ
  const zipH = zipText ? Math.min(5, H * 0.18) : 0;
  const along = H - zipH;
  const nameScale = item.kind === 'to' ? 1.3 : 1.15;
  const build = (addr: string[]) => [
    ...addr.map((t, i) => ({ t, scale: 1, indent: i > 0 ? 2 : 0, cls: 'l-addr' })),
    ...comp.org.map((t) => ({ t, scale: 1, indent: 1, cls: 'l-org' })),
    ...comp.names.map((t) => ({ t, scale: nameScale, indent: 1, cls: 'l-name' })),
    ...(tel ? [{ t: tel, scale: 0.85, indent: 2, cls: 'l-tel' }] : []),
  ];
  const fitOf = (cs: ReturnType<typeof build>) => growScale(cs.map((c) => ({ len: vlen(c.t, s.numMode, s.kanjiStyle) + c.indent, scale: c.scale, grow: c.cls === 'l-name' })), along, W, s.maxPt, nameScale, 2.4, 5, 1.3);
  let cols = build(comp.addr);
  let g = fitOf(cols);
  // 住所が長くて小さくなるときは、番地の前で 2 行に分ける（大きくなるときだけ）
  const sp = comp.addr[0] ? splitAddress(comp.addr[0]) : null;
  if (sp && g.base < s.maxPt) {
    const alt = build([sp[0], sp[1], ...comp.addr.slice(1)]);
    const g2 = fitOf(alt);
    if (g2.base > g.base) {
      cols = alt;
      g = g2;
    }
  }
  const base = g.base;
  return (
    <div class="label-in v" style={{ padding: mm(pad), fontFamily: font }}>
      {zipText && (
        <div class="l-zip" style={{ height: mm(zipH), fontSize: pt(Math.min(base, fitLine(emLength(zipText), W, (zipH / MM_PER_PT) * 0.85)) ) }}>
          {zipText}
        </div>
      )}
      <div class="vbox" style={{ height: mm(along) }}>
        {cols.map((c, i) => (
          <VLine key={i} text={c.t} mode={s.numMode} style={s.kanjiStyle} class={c.cls} css={{ fontSize: pt(Math.round(base * (c.cls === 'l-name' ? g.scale : c.scale) * 2) / 2), paddingTop: c.indent ? `${c.indent}em` : undefined }} />
        ))}
      </div>
    </div>
  );
}

export function labelItems(contacts: Contact[], sender: Sender, s: LabelSettings): LabelItem[] {
  if (s.content === 'from') return Array.from({ length: Math.max(1, Math.min(500, s.senderCount)) }, () => ({ kind: 'from', s: sender }) as LabelItem);
  return contacts.filter((c) => c.selected).map((c) => ({ kind: 'to', c }) as LabelItem);
}

export function labelPages(contacts: Contact[], sender: Sender, s: LabelSettings) {
  const per = s.layout.cols * s.layout.rows;
  return paginate(labelItems(contacts, sender, s), per, s.start, s.content === 'from' ? 1 : s.copies);
}

export function LabelSheet({ cells, s, onCell, page }: { cells: (LabelItem | null)[]; s: LabelSettings; onCell?: (i: number) => void; page: number }) {
  const rects = cellRects(s.layout);
  return (
    <Page w={A4.w} h={A4.h} label={`ラベル ${page + 1} 枚目`} testid="label-page">
      {rects.map((r0, i) => {
        const r = shift(r0, s.dx, s.dy);
        const it = cells[i];
        const skipped = page === 0 && i < s.start - 1;
        return (
          <div key={i} class={`cell${s.outline ? ' outline' : ''}${skipped ? ' skipped' : ''}${it ? '' : ' empty'}`} style={box(r)} data-cell={i + 1} onClick={onCell ? () => onCell(i) : undefined}>
            {it && <LabelCell item={it} r={r} s={s} />}
          </div>
        );
      })}
    </Page>
  );
}

// ---- 封筒・はがき ----

function ZipRow({ digits, rects, draw, size }: { digits: string[]; rects: Rect[]; draw: boolean; size?: number }) {
  return (
    <>
      {rects.map((r, i) => (
        <div key={i} class={`zipbox${draw ? ' drawn' : ''}`} style={{ ...box(r), fontSize: pt(size ?? Math.round((r.h * 0.78) / MM_PER_PT)) }} data-zip={i}>
          {digits[i] ?? ''}
        </div>
      ))}
    </>
  );
}

function VBlock({ cols, rect, maxPt, e, testid, align = 'start' }: { cols: { t: string; scale: number; indent?: number; cls?: string }[]; rect: Rect; maxPt: number; e: EnvSettings; testid?: string; align?: 'start' | 'center' }) {
  const base = fitWeighted(
    cols.map((c) => ({ len: vlen(c.t, e.numMode, e.kanjiStyle) + (c.indent ?? 0), scale: c.scale })),
    rect.h,
    rect.w,
    maxPt,
    6,
    1.45,
  );
  return (
    <div class={`vwrap abs ${align}`} style={box(rect)} data-testid={testid} data-pt={base}>
      <div class="vbox">
        {cols.map((c, i) => (
          <VLine key={i} text={c.t} mode={e.numMode} style={e.kanjiStyle} class={c.cls} css={{ fontSize: pt(Math.round(base * c.scale * 2) / 2), paddingTop: c.indent ? `${c.indent}em` : undefined }} />
        ))}
      </div>
    </div>
  );
}

function HBlock({ lines, rect, maxPt, testid, align = 'left' }: { lines: { t: string; scale: number; cls?: string }[]; rect: Rect; maxPt: number; testid?: string; align?: 'left' | 'center' }) {
  const base = fitWeighted(lines.map((l) => ({ len: emLength(l.t), scale: l.scale })), rect.w, rect.h, maxPt, 6, 1.4);
  return (
    <div class={`hbox abs ${align}`} style={box(rect)} data-testid={testid} data-pt={base}>
      {lines.map((l, i) => (
        <div key={i} class={l.cls} style={{ fontSize: pt(Math.round(base * l.scale * 2) / 2) }}>
          {l.t}
        </div>
      ))}
    </div>
  );
}

export function EnvelopeFront({ c, sender, e }: { c: Contact; sender: Sender; e: EnvSettings }) {
  const env = envelopeById(e.env);
  const { w: W, h: H } = env;
  const comp = composeContact(c, { chome: e.chome });
  const zr = zipBoxes(W, e.dx + e.zipDx, e.dy + e.zipDy);
  const showSender = env.id === 'hagaki' && e.senderOnFront && (sender.name.trim() || sender.addr1.trim());
  const sc = composeSender(sender, { chome: e.chome });
  const o = (r: Rect) => shift(r, e.dx, e.dy);
  const scaleMax = env.id === 'kaku2' ? 1.5 : env.id === 'hagaki' ? 0.9 : 1;
  const top = 12 + 8 + 6;
  return (
    <Page w={W} h={H} label={`${env.short} ${c.name || c.company}`} testid="env-page">
      <div class="env-in" style={{ fontFamily: FONT_STACK[e.font] }}>
        <ZipRow digits={zipDigits(comp.zip)} rects={zr} draw={e.drawZipBoxes} />
        {e.vertical ? (
          <>
            <VBlock testid="env-addr" e={e} maxPt={e.maxPt * 0.62 * scaleMax} rect={o({ x: W * 0.72 - 3, y: top, w: W * 0.28 - 6, h: H - top - 12 })} cols={comp.addr.map((t, i) => ({ t, scale: 1, indent: i ? 3 : 0, cls: 'e-addr' }))} />
            <VBlock
              testid="env-name"
              e={e}
              align="center"
              maxPt={e.maxPt * scaleMax}
              rect={o(showSender ? { x: W * 0.32, y: top + H * 0.04, w: W * 0.36, h: H - 16 - top - H * 0.04 } : { x: W * 0.25, y: top + H * 0.04, w: W * 0.45, h: H - 16 - top - H * 0.04 })}
              cols={[...comp.org.map((t) => ({ t, scale: 0.55, indent: 1, cls: 'e-org' })), ...comp.names.map((t) => ({ t, scale: 1, cls: 'e-name' }))]}
            />
          </>
        ) : (
          <>
            <HBlock testid="env-addr" maxPt={e.maxPt * 0.55 * scaleMax} rect={o({ x: W * 0.12, y: top + 8, w: W * 0.8, h: H * 0.22 })} lines={[...comp.addr.map((t, i) => ({ t: i ? `　${t}` : t, scale: 1, cls: 'e-addr' })), ...comp.org.map((t) => ({ t, scale: 1, cls: 'e-org' }))]} />
            <HBlock testid="env-name" align="center" maxPt={e.maxPt * scaleMax} rect={o({ x: W * 0.08, y: top + 8 + H * 0.24, w: W * 0.84, h: H * 0.3 })} lines={comp.names.map((t) => ({ t, scale: 1, cls: 'e-name' }))} />
          </>
        )}
        {showSender && (
          <>
            {e.vertical ? (
              <VBlock e={e} testid="env-sender" maxPt={11} rect={o({ x: 5, y: H * 0.45, w: W * 0.26, h: H * 0.55 - 17 })} cols={[...sc.addr.map((t, i) => ({ t, scale: 1, indent: i ? 2 : 0 })), ...sc.org.map((t) => ({ t, scale: 1, indent: 1 })), ...sc.names.map((t) => ({ t, scale: 1.3, indent: 3 }))]} />
            ) : (
              <HBlock testid="env-sender" maxPt={9} rect={o({ x: 6, y: H - 42, w: W * 0.55, h: 24 })} lines={[...sc.addr.map((t) => ({ t, scale: 1 })), ...sc.org.map((t) => ({ t, scale: 1 })), ...sc.names.map((t) => ({ t, scale: 1.2 }))]} />
            )}
            <ZipRow digits={zipDigits(sc.zip)} rects={senderZipBoxes(W, H, e.dx + e.zipDx, e.dy)} draw={e.drawZipBoxes} />
          </>
        )}
      </div>
    </Page>
  );
}

/** 封筒の裏（差出人） */
export function EnvelopeBack({ sender, e }: { sender: Sender; e: EnvSettings }) {
  const env = envelopeById(e.env);
  const { w: W, h: H } = env;
  const sc = composeSender(sender, { chome: e.chome });
  const o = (r: Rect) => shift(r, e.dx, e.dy);
  const big = env.id === 'kaku2' ? 1.5 : 1;
  return (
    <Page w={W} h={H} label={`${env.short} 裏（差出人）`} testid="env-back">
      <div class="env-in" style={{ fontFamily: FONT_STACK[e.font] }}>
        {e.vertical ? (
          <VBlock e={e} testid="env-sender" maxPt={13 * big} rect={o({ x: W * 0.12, y: H * 0.48, w: W * 0.36, h: H * 0.52 - 22 })} cols={[...sc.addr.map((t, i) => ({ t, scale: 1, indent: i ? 2 : 0 })), ...sc.org.map((t) => ({ t, scale: 1, indent: 1 })), ...sc.names.map((t) => ({ t, scale: 1.35, indent: 3 })), ...(sc.tel ? [{ t: `電話 ${sc.tel}`, scale: 0.8, indent: 2 }] : [])]} />
        ) : (
          <HBlock testid="env-sender" maxPt={10 * big} rect={o({ x: W * 0.1, y: H * 0.62, w: W * 0.8, h: H * 0.28 })} lines={[...sc.addr.map((t) => ({ t, scale: 1 })), ...sc.org.map((t) => ({ t, scale: 1 })), ...sc.names.map((t) => ({ t, scale: 1.25 })), ...(sc.tel ? [{ t: `TEL ${sc.tel}`, scale: 0.85 }] : [])]} />
        )}
        {sc.zip && (
          <div class="back-zip abs" style={box(o({ x: W * 0.1, y: H - 18, w: W * 0.4, h: 7 }))}>
            〒{sc.zip}
          </div>
        )}
      </div>
    </Page>
  );
}

/** テスト印刷（普通紙に印刷して封筒と重ね、ずれを測る） */
export function TestPage({ e }: { e: EnvSettings }) {
  const env = envelopeById(e.env);
  const { w: W, h: H } = env;
  const ticks: JSX.Element[] = [];
  for (let x = 0; x <= W; x += 5) ticks.push(<div key={`x${x}`} class={`tick x${x % 10 ? '' : ' major'}`} style={{ left: mm(x + e.dx), top: mm(e.dy) }}>{x % 10 || !x ? '' : <span>{x}</span>}</div>);
  for (let y = 0; y <= H; y += 5) ticks.push(<div key={`y${y}`} class={`tick y${y % 10 ? '' : ' major'}`} style={{ top: mm(y + e.dy), left: mm(e.dx) }}>{y % 10 || !y ? '' : <span>{y}</span>}</div>);
  return (
    <Page w={W} h={H} label="テスト印刷" testid="test-page">
      <div class="test-frame" style={box({ x: e.dx, y: e.dy, w: W, h: H })} />
      <div class="test-cross h" style={{ top: mm(H / 2 + e.dy) }} />
      <div class="test-cross v" style={{ left: mm(W / 2 + e.dx) }} />
      {ticks}
      <ZipRow digits={'1234567'.split('')} rects={zipBoxes(W, e.dx + e.zipDx, e.dy + e.zipDy)} draw />
      <div class="test-note abs" style={box({ x: 14, y: H * 0.3, w: W - 28, h: H * 0.4 })}>
        <p>
          <b>テスト印刷（{env.short}）</b>
        </p>
        <p>普通紙に印刷して封筒（はがき）と重ね、明かりに透かして比べます。外枠が紙の端に、郵便番号の数字が枠の中に来ていれば合っています。</p>
        <p>ずれていたら、ずれた mm を「位置の補正」（全体）や「郵便番号枠の補正」に入れます。右・下へ動かすときはプラスです。</p>
        <p>今の補正: 全体 横 {e.dx}mm・縦 {e.dy}mm ／ 郵便番号枠 横 {e.zipDx}mm・縦 {e.zipDy}mm</p>
      </div>
    </Page>
  );
}

// ---- 名刺 ----

function Qr({ text, size, testid }: { text: string; size: number; testid?: string }) {
  if (!text.trim()) return null;
  let p: { d: string; view: number };
  try {
    p = qrPath(makeMatrix(text, 'M'), 2);
  } catch {
    return <div class="qr-err">QR に入りきりません</div>;
  }
  return (
    <svg class="qr" viewBox={`0 0 ${p.view} ${p.view}`} style={{ width: mm(size), height: mm(size) }} role="img" aria-label="QR コード" data-testid={testid} shape-rendering="crispEdges">
      <rect width={p.view} height={p.view} fill="#fff" />
      <path d={p.d} fill="#000" />
    </svg>
  );
}

export function qrText(d: CardData): string {
  if (d.qr === 'url') return d.url.trim();
  if (d.qr === 'vcard' && d.name.trim()) return vcard({ name: d.name, kana: d.kana, company: d.company, title: [d.dept, d.title].filter(Boolean).join(' '), tel: d.tel || d.mobile, email: d.email, url: d.url, address: [d.zip && `〒${d.zip}`, d.addr].filter(Boolean).join(' ') });
  return '';
}

function contactLines(d: CardData): string[] {
  return [
    d.zip || d.addr ? `${d.zip ? `〒${d.zip} ` : ''}${d.addr}` : '',
    d.tel ? `TEL ${d.tel}` : '',
    d.mobile ? `携帯 ${d.mobile}` : '',
    d.email ? `${d.email}` : '',
    d.url ? `${d.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}` : '',
    ...d.extra.split('\n'),
  ].filter((s) => s.trim());
}

export function CardFront({ d }: { d: CardData }) {
  const font = FONT_STACK[d.font];
  const q = qrText(d);
  const role = [d.dept, d.title].filter(Boolean).join('　');
  const nameLen = emLength(d.name || '名前');
  const logo = d.logo ? <img class="logo" src={d.logo} alt="" /> : null;
  if (d.template === 'tate') {
    return (
      <div class={`card tpl-tate${q ? ' has-qr' : ''}`} style={{ fontFamily: font, '--accent': d.accent } as CSS}>
        {logo}
        <div class="tate-cols">
          <VLine text={d.company} mode="tcy" style="digit" class="c-company" css={{ fontSize: '8pt' }} />
          {role && <VLine text={role} mode="tcy" style="digit" class="c-role" css={{ fontSize: '7pt', paddingTop: '1em' }} />}
          <span class="c-name-v" style={{ fontSize: pt(Math.min(18, fitLine(nameLen + 1, 40, 18))) }}>
            {d.name}
          </span>
          {d.kana && <span class="c-kana-v">{d.kana}</span>}
          <div class="tate-info">
            {[d.zip ? `〒${d.zip}` : '', d.addr].filter((t) => t.trim()).map((l, i) => (
              <VLine key={`a${i}`} text={l} mode="tcy" style="digit" css={{ fontSize: pt(Math.min(6.5, fitLine(vlen(l, 'tcy', 'digit'), 43, 6.5))) }} />
            ))}
            {/* 電話・メール・URL は英数字を横に寝かせて読みやすく */}
            {[d.tel ? `TEL ${d.tel}` : '', d.mobile ? `携帯 ${d.mobile}` : '', d.email, d.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), ...d.extra.split('\n')]
              .filter((t) => t.trim())
              .map((l, i) => (
                <span key={`c${i}`} class="vl" style={{ fontSize: pt(Math.min(6.5, fitLine(emLength(l), 43, 6.5))) }}>
                  {l}
                </span>
              ))}
          </div>
        </div>
        {q && (
          <div class="c-qr">
            <Qr text={q} size={14} testid="card-qr" />
          </div>
        )}
      </div>
    );
  }
  const lines = contactLines(d);
  const infoSize = Math.min(6.5, ...lines.map((l) => fitLine(emLength(l), q ? 62 : 80, 6.5)));
  return (
    <div class={`card tpl-${d.template}`} style={{ fontFamily: font, '--accent': d.accent } as CSS}>
      {d.template === 'band' && <div class="band" />}
      <div class="c-head">
        <div>
          {d.company && <div class="c-company">{d.company}</div>}
          {role && <div class="c-role">{role}</div>}
        </div>
        {logo}
      </div>
      <div class="c-main">
        {d.kana && <div class="c-kana">{d.kana}</div>}
        <div class="c-name" style={{ fontSize: pt(Math.min(17, fitLine(nameLen, 60, 17))) }}>
          {d.name}
        </div>
      </div>
      <div class="c-foot">
        <div class="c-info" style={{ fontSize: pt(infoSize) }}>
          {lines.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
        {q && <Qr text={q} size={15} testid="card-qr" />}
      </div>
    </div>
  );
}

export function CardBack({ d }: { d: CardData }) {
  const font = FONT_STACK[d.font];
  if (d.back === 'qr') {
    const q = qrText(d) || d.url;
    return (
      <div class="card back back-qr" style={{ fontFamily: font, '--accent': d.accent } as CSS}>
        <Qr text={q} size={26} testid="card-back-qr" />
        {d.backText && <div class="back-text">{d.backText}</div>}
      </div>
    );
  }
  if (d.back === 'en') {
    return (
      <div class="card back back-en" style={{ fontFamily: FONT_STACK.gothic, '--accent': d.accent } as CSS}>
        {d.enCompany && <div class="en-company">{d.enCompany}</div>}
        <div class="en-name">{d.enName}</div>
        {d.enTitle && <div class="en-title">{d.enTitle}</div>}
        <div class="en-info">
          {d.enAddr && <div>{d.enAddr}</div>}
          {d.tel && <div>Tel: +81 {d.tel.replace(/^0/, '')}</div>}
          {d.email && <div>{d.email}</div>}
          {d.url && <div>{d.url.replace(/^https?:\/\//, '')}</div>}
        </div>
      </div>
    );
  }
  return (
    <div class="card back back-msg" style={{ fontFamily: font, '--accent': d.accent } as CSS}>
      <div class="back-text big">{d.backText}</div>
    </div>
  );
}

/** 名刺の各ページで、どの面に印刷するか（表の面の番号順） */
export function cardPages(d: CardData): boolean[][] {
  const per = CARD_SHEET.cols * CARD_SHEET.rows;
  const items = Array.from({ length: Math.max(1, Math.min(per * 20, d.count || 1)) }, () => true);
  return paginate(items, per, d.start).map((p) => p.map((x) => !!x));
}

export function CardSheet({ d, side, page, filled, onCell }: { d: CardData; side: 'front' | 'back'; page: number; filled: boolean[]; onCell?: (i: number) => void }) {
  const rects = cellRects(CARD_SHEET);
  const order = side === 'back' ? backOrder(CARD_SHEET.cols, CARD_SHEET.rows, d.flip) : rects.map((_, i) => i);
  const dx = side === 'back' ? d.bdx : d.dx;
  const dy = side === 'back' ? d.bdy : d.dy;
  return (
    <Page w={A4.w} h={A4.h} label={`名刺 ${page + 1} 枚目（${side === 'back' ? '裏' : '表'}）`} testid={side === 'back' ? 'card-back-page' : 'card-page'}>
      {rects.map((r0, i) => {
        const src = order[i];
        const on = filled[src];
        return (
          <div key={i} class={`cell card-cell${d.outline ? ' outline' : ''}${on ? '' : ' empty'}`} style={box(shift(r0, dx, dy))} data-cell={i + 1} onClick={onCell ? () => onCell(i) : undefined}>
            {on && (side === 'back' ? <CardBack d={d} /> : <CardFront d={d} />)}
          </div>
        );
      })}
    </Page>
  );
}

export const CARD_SIZE = CARD;
