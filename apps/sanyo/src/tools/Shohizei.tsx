import { exclusiveCandidates, fromExclusive, fromInclusive, invoice, type TaxMode } from '../lib/tax.ts';
import { ROUNDING_LABEL, comma, yen } from '../lib/num.ts';
import { decodeList, encodeList } from '../lib/storage.ts';
import { Lines, NumField, ResultCard, RowButton, Segmented, BasisTable } from '../components/ui.tsx';
import { OTHER_BASIS } from '../config/rates.ts';
import { ROUNDING_OPTIONS, isEmpty, roundingOf, yenOf, intOf, type ToolDef } from './types.ts';
import { parseYen } from '../lib/num.ts';

const DEFAULT_ITEMS = encodeList([
  ['おにぎり', '150', '2', '8'],
  ['お茶', '130', '1', '8'],
  ['ノート', '220', '1', '10'],
]);

function Single({ p, set }: Parameters<ToolDef['View']>[0]) {
  const dir = p.dir === 'in' ? 'in' : 'ex';
  const rate = p.rate === '8' ? 8 : 10;
  const rnd = roundingOf(p.rnd);
  const amt = yenOf(p.amt);
  const empty = isEmpty(p.amt);
  const r = dir === 'ex' ? fromExclusive(amt, rate, rnd) : fromInclusive(amt, rate, rnd);
  const other = rate === 10 ? 8 : 10;
  const r2 = dir === 'ex' ? fromExclusive(amt, other, rnd) : fromInclusive(amt, other, rnd);
  const cands = dir === 'in' ? exclusiveCandidates(amt, rate, rnd) : [];
  const answer = dir === 'ex' ? r.total : r.base;
  const summary = `${dir === 'ex' ? `税抜 ${yen(amt)}` : `税込 ${yen(amt)}`}（消費税 ${rate}%・${ROUNDING_LABEL[rnd]}）\n税抜 ${yen(r.base)} ／ 消費税 ${yen(r.tax)} ／ 税込 ${yen(r.total)}`;
  return (
    <div class="tool-grid">
      <div class="inputs">
        <Segmented
          label="何から計算しますか"
          value={dir}
          onChange={(v) => set({ dir: v })}
          options={[
            { value: 'ex', label: '税抜 → 税込' },
            { value: 'in', label: '税込 → 税抜' },
          ]}
        />
        <NumField id="amt" label={dir === 'ex' ? '税抜の金額' : '税込の金額'} value={p.amt} onChange={(v) => set({ amt: v })} unit="円" hint="「1200+800」「3万」のような式も入力できます" />
        <Segmented
          label="税率"
          value={String(rate)}
          onChange={(v) => set({ rate: v })}
          options={[
            { value: '10', label: '10%（標準）' },
            { value: '8', label: '8%（軽減）' },
          ]}
        />
        <Segmented label="1 円未満の端数" value={rnd} onChange={(v) => set({ rnd: v })} options={ROUNDING_OPTIONS} />
      </div>
      <ResultCard label={dir === 'ex' ? `税込価格（${rate}%）` : `税抜価格（${rate}%）`} big={empty ? '—' : yen(answer)} peek={empty ? undefined : `${dir === 'ex' ? '税込' : '税抜'} ${yen(answer)}`} summary={summary} tone={empty ? 'muted' : undefined}>
        <Lines
          label="内訳"
          items={[
            ['税抜（本体価格）', yen(r.base), { copy: String(r.base) }],
            [`消費税（${rate}%）`, yen(r.tax), { copy: String(r.tax) }],
            ['税込', yen(r.total), { strong: true, sep: true, copy: String(r.total) }],
          ]}
        />
        <p class="aside">
          {other}% なら: 税抜 {yen(r2.base)}・消費税 {yen(r2.tax)}・税込 {yen(r2.total)}
        </p>
        {dir === 'in' && !empty && (
          <p class="aside" data-testid="candidates">
            {cands.length === 0
              ? `外税（税抜 × ${rate}% を${ROUNDING_LABEL[rnd]}）で計算すると、ちょうど税込 ${yen(amt)} になる税抜価格はありません。`
              : `外税で計算してこの税込価格になる税抜価格: ${cands.map((c) => yen(c)).join('・')}`}
          </p>
        )}
      </ResultCard>
    </div>
  );
}

type Row = [string, string, string, string];

function Items({ p, set }: Parameters<ToolDef['View']>[0]) {
  const rows = decodeList(p.items, 4) as Row[];
  const imode: TaxMode = p.imode === 'inclusive' ? 'inclusive' : 'exclusive';
  const rnd = roundingOf(p.rnd);
  const update = (next: Row[]) => set({ items: encodeList(next) });
  const items = rows
    .map((r) => ({ name: r[0], price: parseYen(r[1]) ?? 0, qty: intOf(r[2], 1, 0, 9999), rate: r[3] === '8' ? 8 : 10 }))
    .filter((x) => x.price !== 0);
  const res = invoice(items, imode, rnd);
  const diff = res.perItemTax - res.tax;
  const summary = [
    `合計 ${yen(res.total)}（${imode === 'exclusive' ? '外税' : '内税'}・税率ごとに${ROUNDING_LABEL[rnd]}）`,
    ...res.groups.map((g) => `${g.rate}% 対象 ${yen(g.total)}（税抜 ${yen(g.base)}・消費税 ${yen(g.tax)}）`),
    `消費税 合計 ${yen(res.tax)}`,
  ].join('\n');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <Segmented
          label="品目の金額"
          value={imode}
          onChange={(v) => set({ imode: v })}
          options={[
            { value: 'exclusive', label: '税抜（外税）' },
            { value: 'inclusive', label: '税込（内税）' },
          ]}
        />
        <fieldset class="items">
          <legend class="field-label">品目（単価・数量・税率）</legend>
          {rows.map((r, i) => (
            <div class="item-row" key={i}>
              <input class="item-name" type="text" aria-label={`品目 ${i + 1} の名前`} value={r[0]} placeholder={`品目 ${i + 1}`} onInput={(e) => update(rows.map((x, j) => (j === i ? [(e.target as HTMLInputElement).value.slice(0, 30), x[1], x[2], x[3]] : x)))} />
              <NumField hideLabel label={`品目 ${i + 1} の単価`} placeholder="単価" value={r[1]} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], v, x[2], x[3]] : x)))} unit="円" width="narrow" />
              <NumField hideLabel label={`品目 ${i + 1} の数量`} placeholder="数量" unit="個" kind="int" value={r[2]} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], x[1], v, x[3]] : x)))} width="narrow" />
              <Segmented small label={`品目 ${i + 1} の税率`} hideLabel name={`rate-${i}`} value={r[3] === '8' ? '8' : '10'} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], x[1], x[2], v] : x)))} options={[{ value: '10', label: '10%' }, { value: '8', label: '8%' }]} />
              <RowButton icon="minus" label={`品目 ${i + 1} を削除`} onClick={() => update(rows.filter((_, j) => j !== i))} />
            </div>
          ))}
          <RowButton icon="plus" label="品目を追加" disabled={rows.length >= 50} onClick={() => update([...rows, ['', '', '1', rows.at(-1)?.[3] ?? '10']])} />
        </fieldset>
        <Segmented label="1 円未満の端数（税率ごとに 1 回）" value={rnd} onChange={(v) => set({ rnd: v })} options={ROUNDING_OPTIONS} />
      </div>
      <ResultCard label="合計（税込）" big={yen(res.total)} peek={`合計 ${yen(res.total)}`} summary={summary} tone={items.length ? undefined : 'muted'}>
        <Lines
          label="税率ごとの内訳"
          items={[
            ...res.groups.flatMap((g): Parameters<typeof Lines>[0]['items'] => [
              [`${g.rate}% 対象（${g.count} 品目）`, yen(g.total), { strong: true }],
              [`　税抜`, yen(g.base)],
              [`　消費税`, yen(g.tax), { copy: String(g.tax) }],
            ]),
            ['税抜 合計', yen(res.base), { sep: true }],
            ['消費税 合計', yen(res.tax), { copy: String(res.tax) }],
            ['税込 合計', yen(res.total), { strong: true, copy: String(res.total) }],
          ]}
        />
        {items.length > 0 && (
          <p class="aside" data-testid="peritem">
            品目ごとに端数処理して足すと消費税は {yen(res.perItemTax)}
            {diff === 0 ? '（今回は同じ）' : `（${diff > 0 ? '+' : '−'}${comma(Math.abs(diff))}円の差）`}。インボイス（適格請求書）では、1 枚につき税率ごとに 1 回だけ端数処理します。
          </p>
        )}
      </ResultCard>
    </div>
  );
}

export const shohizei: ToolDef = {
  id: 'shohizei',
  defaults: () => ({ mode: 'single', dir: 'ex', amt: '1000', rate: '10', rnd: 'floor', imode: 'exclusive', items: DEFAULT_ITEMS }),
  View: (props) => (
    <>
      <Segmented
        label="計算のしかた"
        hideLabel
        value={props.p.mode === 'items' ? 'items' : 'single'}
        onChange={(v) => props.set({ mode: v })}
        options={[
          { value: 'single', label: '1 つの金額' },
          { value: 'items', label: '複数品目・8%/10% 混在' },
        ]}
      />
      {props.p.mode === 'items' ? <Items {...props} /> : <Single {...props} />}
      <BasisTable caption="計算の前提（消費税）" rows={OTHER_BASIS.slice(0, 2)} />
    </>
  ),
};
