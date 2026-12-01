import { addPct, beforePct, changePct, pctOf, ratioPct } from '../lib/convert.ts';
import { fmtRat, sub, type Rat } from '../lib/num.ts';
import { Lines, NumField, ResultCard, Segmented } from '../components/ui.tsx';
import { isEmpty, ratOf, type ToolDef } from './types.ts';

type Mode = 'ratio' | 'change' | 'of' | 'add' | 'before';
const MODES: Array<{ value: Mode; label: string }> = [
  { value: 'ratio', label: 'A は B の何％' },
  { value: 'change', label: '増減率' },
  { value: 'of', label: 'B の X％' },
  { value: 'add', label: 'X％ 増し・引き' },
  { value: 'before', label: '増える前の値' },
];
const n = (r: Rat | null, d = 4) => (r ? fmtRat(r, d) : '—');

export const percent: ToolDef = {
  id: 'percent',
  defaults: () => ({ mode: 'ratio', a: '30', b: '120', x: '15' }),
  View: ({ p, set }) => {
    const mode: Mode = MODES.some((m) => m.value === p.mode) ? (p.mode as Mode) : 'ratio';
    const a = ratOf(p.a);
    const b = ratOf(p.b);
    const x = ratOf(p.x);
    let big = '—';
    let label = '';
    let lines: Parameters<typeof Lines>[0]['items'] = [];
    let summary = '';
    let err = false;
    if (mode === 'ratio') {
      const r = ratioPct(a, b);
      label = 'A は B の';
      big = r ? `${n(r, 2)}%` : '—';
      err = !r;
      summary = `${n(a)} は ${n(b)} の ${big}`;
      lines = [['割合（小数）', r ? n({ n: r.n, d: r.d * 100n }, 6) : '—'], ['残り（B − A）', n(sub(b, a))]];
    } else if (mode === 'change') {
      const r = changePct(a, b);
      label = 'A から B への増減率';
      big = r ? `${r.n > 0n ? '+' : r.n < 0n ? '−' : ''}${n(r.n < 0n ? { n: -r.n, d: r.d } : r, 2)}%` : '—';
      err = !r;
      summary = `${n(a)} → ${n(b)}: ${big}（差 ${n(sub(b, a))}）`;
      lines = [['差（B − A）', n(sub(b, a))], ['倍率（B ÷ A）', a.n === 0n ? '—' : `${n({ n: b.n * a.d, d: b.d * a.n }, 4)} 倍`]];
    } else if (mode === 'of') {
      const r = pctOf(b, x);
      label = 'B の X％';
      big = n(r);
      summary = `${n(b)} の ${n(x)}% = ${big}`;
      lines = [['残り（B − その値）', n(sub(b, r))]];
    } else if (mode === 'add') {
      const up = addPct(a, x);
      const down = addPct(a, { n: -x.n, d: x.d });
      label = `A の ${n(x)}% 増し`;
      big = n(up);
      summary = `${n(a)} の ${n(x)}% 増し = ${n(up)}、${n(x)}% 引き = ${n(down)}`;
      lines = [[`${n(x)}% 増し`, n(up), { strong: true }], [`${n(x)}% 引き`, n(down)], ['増える量', n(sub(up, a))]];
    } else {
      const r = beforePct(b, x);
      label = `${n(x)}% 増えて B になる前の値`;
      big = n(r);
      err = !r;
      summary = `${n(x)}% 増えて ${n(b)} → 元は ${big}`;
      lines = [['増えた量', r ? n(sub(b, r)) : '—']];
    }
    const showA = mode === 'ratio' || mode === 'change' || mode === 'add';
    const showB = mode !== 'add';
    const showX = mode === 'of' || mode === 'add' || mode === 'before';
    return (
      <>
        <Segmented label="計算の種類" hideLabel value={mode} onChange={(v) => set({ mode: v })} options={MODES} />
        <div class="tool-grid">
          <div class="inputs">
            {showA && <NumField id="a" label={mode === 'change' ? 'A（前の値）' : 'A'} kind="dec" value={p.a} onChange={(v) => set({ a: v })} />}
            {showB && <NumField id="b" label={mode === 'change' ? 'B（後の値）' : mode === 'before' ? 'B（増えた後の値）' : 'B（全体）'} kind="dec" value={p.b} onChange={(v) => set({ b: v })} />}
            {showX && <NumField id="x" label="X" kind="dec" unit="%" value={p.x} onChange={(v) => set({ x: v })} hint={mode === 'before' ? '減った場合はマイナス（−20 など）' : undefined} />}
          </div>
          <ResultCard label={label} big={big} tone={err || (isEmpty(p.a) && showA) ? 'error' : undefined} peek={big} summary={summary}>
            <Lines items={lines} />
            {mode === 'change' && <p class="aside">「％」と「ポイント」の違い: 10% → 12% の変化は 2 ポイント増、増減率では 20% 増です。</p>}
          </ResultCard>
        </div>
      </>
    );
  },
};
