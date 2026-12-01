/** 紙面（印刷・プレビュー共通）。寸法はすべて mm */
import type { ComponentChildren } from 'preact';
import type { Field, Problem, Tok } from '../gen/types.ts';
import { parseFrac, toMixed } from '../lib/frac.ts';
import { alignRows, type Cell } from '../lib/hissan.ts';
import { FOOT_MM, HEAD_MM, MARGIN, NAME_MM, layoutMasu, layoutSheet, pageSize } from '../lib/layout.ts';
import type { MasuOpts, Orient, Paper } from '../lib/settings.ts';
import { ClockFace, MoneyItem } from './Figures.tsx';

export type SheetMeta = { title: string; paper: Paper; orient: Orient; nameDate: boolean; seed: string; footer: string };

/** 分数の表示（帯分数も） */
export function FracView({ n, d, w }: { n: number; d: number; w?: number }) {
  return (
    <span class="frw">
      {w ? <span class="fr-w">{w}</span> : null}
      <span class="fr" role="math" aria-label={`${w ? `${w}と` : ''}${d}分の${n}`}>
        <span class="fr-n">{n}</span>
        <span class="fr-d">{d}</span>
      </span>
    </span>
  );
}

/** 答えの文字列を表示（分数は分数の形で、＞＜＝ はそのまま） */
export function AnswerValue({ f }: { f: Field }) {
  if (f.kind === 'frac' || f.kind === 'text') {
    const v = f.answer.includes('/') ? parseFrac(f.answer) : null;
    if (v && v.d !== 1) {
      const mixed = f.answer.includes('と');
      if (mixed) {
        const m = toMixed(v);
        return <FracView n={m.n} d={m.d} w={m.w} />;
      }
      return <FracView n={v.n} d={v.d} />;
    }
  }
  if (f.kind === 'cmp') return <span>{f.answer === '>' ? '＞' : f.answer === '<' ? '＜' : '＝'}</span>;
  return <span>{f.answer}</span>;
}

export type BoxRender = (field: number) => ComponentChildren;

export function ExprView({ toks, p, answer, renderBox }: { toks: Tok[]; p: Problem; answer?: boolean; renderBox?: BoxRender }) {
  return (
    <span class="expr">
      {toks.map((t, i) => {
        switch (t.t) {
          case 'n':
            return <span key={i} class="num">{t.v}</span>;
          case 'op':
            return <span key={i} class="op">{t.v}</span>;
          case 'txt':
            return <span key={i} class="txt">{t.v}</span>;
          case 'f':
            return <FracView key={i} n={t.n} d={t.d} w={t.w} />;
          case 'box': {
            const fi = t.field ?? 0;
            if (renderBox) return <span key={i}>{renderBox(fi)}</span>;
            const f = p.fields[fi];
            const len = f ? f.answer.length : 2;
            const frac = f?.kind === 'frac' || f?.kind === 'text';
            return (
              <span key={i} class={`box${frac ? ' box-frac' : ''}${f?.kind === 'cmp' ? ' box-cmp' : ''}`} style={{ minWidth: `${Math.max(frac ? 3.2 : 2.2, len * 0.62 + 1)}em` }}>
                {answer && f ? <span class="ans"><AnswerValue f={f} /></span> : null}
              </span>
            );
          }
        }
      })}
    </span>
  );
}

function CellRow({ cells, cls = '', op }: { cells: Cell[]; cls?: string; op?: string }) {
  return (
    <div class={`h-row ${cls}`}>
      <span class="h-cell h-op">{op ?? ''}</span>
      {cells.map((c, i) => (
        <span key={i} class={`h-cell${c.dot ? ' dot' : ''}`}>
          {c.d}
        </span>
      ))}
    </div>
  );
}

export function HissanView({ p, answer }: { p: Problem; answer?: boolean }) {
  const h = p.hissan!;
  if (h.op === '÷') {
    const qCells = alignRows([h.q], 'right', h.a.length)[0];
    return (
      <div class="hissan hissan-div" data-testid="hissan">
        <div class="h-row h-q">
          <span class="h-cell h-blank" style={{ width: `${h.b.length * 7.5 + 3}mm` }} />
          {qCells.map((c, i) => (
            <span key={i} class="h-cell ans">
              {answer ? c.d : ''}
            </span>
          ))}
        </div>
        <div class="h-row">
          {h.b.split('').map((d, i) => (
            <span key={i} class="h-cell">{d}</span>
          ))}
          <span class="h-bracket" aria-hidden="true" />
          {h.a.split('').map((d, i) => (
            <span key={i} class="h-cell h-top">{d}</span>
          ))}
        </div>
        {answer && h.r !== '0' ? <p class="h-rem ans">あまり {h.r}</p> : null}
      </div>
    );
  }
  const mode = h.op === '×' ? 'right' : 'point';
  const all = [h.a, h.b, h.result, ...(h.partials ?? [])];
  const width = Math.max(...alignRows(all, mode).map((r) => r.length));
  const [ra, rb, rr] = alignRows([h.a, h.b, h.result], mode, width);
  const parts = h.partials && h.partials.length > 1 ? h.partials.map((x, i) => alignRows([x + '0'.repeat(i)], 'right', width)[0].map((c, k) => (k >= width - i ? { d: '' } : c))) : [];
  return (
    <div class="hissan" data-testid="hissan">
      <CellRow cells={ra} />
      <CellRow cells={rb} op={h.op === '-' ? '−' : h.op} cls="h-line" />
      {parts.length ? (
        <>
          {parts.map((c, i) => (
            <CellRow key={i} cells={answer ? c : c.map(() => ({ d: '' }))} cls={`ans${i === parts.length - 1 ? ' h-line' : ''}`} />
          ))}
        </>
      ) : null}
      <CellRow cells={answer ? rr : rr.map(() => ({ d: '' }))} cls="ans" />
    </div>
  );
}

export function MoneyView({ p }: { p: Problem }) {
  return (
    <div class="money">
      {p.money!.map((v, i) => (
        <MoneyItem key={i} v={v} />
      ))}
    </div>
  );
}

/** 答えの行（筆算・時計・お金・文章題のように式に□がないもの） */
export function AnswerLine({ p, answer }: { p: Problem; answer?: boolean }) {
  return (
    <div class="ans-line">
      {p.fields.map((f, i) => (
        <span key={i} class="ans-slot">
          {f.label ? <span class="lbl">{f.label}</span> : null}
          <span class="box" style={{ minWidth: `${Math.max(2.4, f.answer.length * 0.62 + 1.2)}em` }}>
            {answer ? (
              <span class="ans">
                <AnswerValue f={f} />
              </span>
            ) : null}
          </span>
          {f.suffix ? <span class="sfx">{f.suffix}</span> : null}
        </span>
      ))}
    </div>
  );
}

export function ProblemBody({ p, answer }: { p: Problem; answer?: boolean }) {
  switch (p.view) {
    case 'hissan':
      return (
        <>
          <HissanView p={p} answer={answer} />
          {p.hissan?.op === '÷' && p.fields.length > 1 && !answer ? <AnswerLine p={{ ...p, fields: p.fields.slice(1) }} /> : null}
        </>
      );
    case 'clock':
      return (
        <div class="clock-q">
          <ClockFace h={p.clock!.h} m={p.clock!.m} />
          {p.text ? <p class="q-text">{p.text}</p> : null}
          <AnswerLine p={p} answer={answer} />
        </div>
      );
    case 'money':
      return (
        <div class="money-q">
          {p.text ? <p class="q-text">{p.text}</p> : null}
          <MoneyView p={p} />
          <AnswerLine p={p} answer={answer} />
        </div>
      );
    case 'word':
      return (
        <div class="word-q">
          <p class="q-text">{p.text}</p>
          <div class="word-ans">
            <span class="word-shiki">
              <span class="lbl">しき</span>
              <span class="shiki-line">{answer && p.expr ? <span class="ans"><ExprView toks={p.expr} p={p} /></span> : null}</span>
            </span>
            <span class="word-kotae">
              <span class="lbl">こたえ</span>
              <AnswerLine p={p} answer={answer} />
            </span>
          </div>
        </div>
      );
    default:
      return (
        <div class="expr-q">
          {p.text ? <span class="q-note">{p.text}</span> : null}
          <ExprView toks={p.expr ?? []} p={p} answer={answer} />
        </div>
      );
  }
}

function Header({ meta, answer, total, page, pages }: { meta: SheetMeta; answer: boolean; total: number; page: number; pages: number }) {
  return (
    <header class="sh-head" style={{ height: `${HEAD_MM + (meta.nameDate ? NAME_MM : 0)}mm` }}>
      <div class="sh-title-row" style={{ height: `${HEAD_MM}mm` }}>
        <h2 class="sh-title">
          {answer ? <span class="sh-ans-badge">こたえ</span> : null}
          {meta.title}
        </h2>
        {pages > 1 ? <span class="sh-page">{page + 1}/{pages}</span> : null}
      </div>
      {meta.nameDate ? (
        <div class="sh-name-row" style={{ height: `${NAME_MM}mm` }}>
          <span class="sh-date">
            <span class="sh-blank" />月<span class="sh-blank" />日
          </span>
          <span class="sh-name">
            なまえ<span class="sh-name-line" />
          </span>
          {total > 0 ? (
            <span class="sh-score">
              <span class="sh-blank" />/ {total}
            </span>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}

function Footer({ meta }: { meta: SheetMeta }) {
  return (
    <footer class="sh-foot" style={{ height: `${FOOT_MM}mm` }}>
      {meta.footer}　シード: {meta.seed}
    </footer>
  );
}

function Page({ meta, children, testid }: { meta: SheetMeta; children: ComponentChildren; testid: string }) {
  const s = pageSize(meta.paper, meta.orient);
  return (
    <section class="sheet" data-testid={testid} style={{ width: `${s.w}mm`, height: `${s.h}mm`, padding: `${MARGIN}mm` }}>
      {children}
    </section>
  );
}

/** 問題（と答え）のページ */
export function ProblemSheets({ problems, meta, answers }: { problems: Problem[]; meta: SheetMeta; answers: boolean }) {
  const lay = layoutSheet(problems, meta.paper, meta.orient, meta.nameDate);
  const render = (answer: boolean) =>
    lay.pages.map((idx, pi) => (
      <Page key={`${answer}-${pi}`} meta={meta} testid={answer ? 'answer-sheet' : 'problem-sheet'}>
        <Header meta={meta} answer={answer} total={answer ? 0 : problems.length} page={pi} pages={lay.pages.length} />
        <ol class={`sh-grid view-${problems[0]?.view ?? 'expr'}`} style={{ gridTemplateColumns: `repeat(${lay.cols}, 1fr)`, gridAutoRows: `${lay.rowH}mm` }} start={idx[0] + 1}>
          {idx.map((i) => (
            <li key={i} class="q" data-q={i + 1}>
              <span class="q-no">({i + 1})</span>
              <ProblemBody p={problems[i]} answer={answer} />
            </li>
          ))}
        </ol>
        <Footer meta={meta} />
      </Page>
    ));
  return (
    <>
      {render(false)}
      {answers ? render(true) : null}
    </>
  );
}

/** 漢字・ひらがなのマス目 */
export function MasuSheets({ m, meta }: { m: MasuOpts; meta: SheetMeta }) {
  const lay = layoutMasu(m, meta.paper, meta.orient, meta.nameDate);
  return (
    <>
      {lay.pages.map((chars, pi) => {
        // 縦書き: 右の列から 1 文字ずつ。横書き: 上の行から 1 文字ずつ
        const lines = m.dir === 'tate' ? lay.cols : lay.rows;
        const len = m.dir === 'tate' ? lay.rows : lay.cols;
        const grid = Array.from({ length: lines }, (_, li) =>
          Array.from({ length: len }, (_, k) => {
            const ch = chars[li];
            if (!ch) return { ch: '', cls: '' };
            if (k === 0) return { ch, cls: 'model' };
            if (k <= m.traces) return { ch, cls: 'trace' };
            return { ch: '', cls: '' };
          }),
        );
        return (
          <Page key={pi} meta={meta} testid="masu-sheet">
            <Header meta={meta} answer={false} total={0} page={pi} pages={lay.pages.length} />
            <div
              class={`masu masu-${m.dir}${m.guide ? ' masu-guide' : ''}`}
              style={{
                '--cell': `${m.size}mm`,
                gridTemplateColumns: `repeat(${lay.cols}, ${m.size}mm)`,
                gridTemplateRows: `repeat(${lay.rows}, ${m.size}mm)`,
              }}
            >
              {grid.map((line, li) =>
                line.map((c, k) => (
                  <span
                    key={`${li}-${k}`}
                    class={`masu-cell ${c.cls}`}
                    style={m.dir === 'tate' ? { gridColumn: String(lay.cols - li), gridRow: String(k + 1) } : { gridColumn: String(k + 1), gridRow: String(li + 1) }}
                  >
                    {c.ch}
                  </span>
                )),
              )}
            </div>
            <Footer meta={meta} />
          </Page>
        );
      })}
    </>
  );
}
