import { compareUnit } from '../lib/convert.ts';
import { fmtRat, mul, rat } from '../lib/num.ts';
import { decodeList, encodeList } from '../lib/storage.ts';
import { Lines, NumField, ResultCard, RowButton, Segmented } from '../components/ui.tsx';
import { isEmpty, ratOf, type ToolDef } from './types.ts';

type Row = [string, string, string, string];
const DEFAULT_ITEMS = encodeList([
  ['A', '198', '500', '1'],
  ['B', '348', '1000', '1'],
]);

export const tanka: ToolDef = {
  id: 'tanka',
  defaults: () => ({ items: DEFAULT_ITEMS, unit: 'g', per: '100' }),
  View: ({ p, set }) => {
    const rows = decodeList(p.items, 4) as Row[];
    const unit = (p.unit || 'g').slice(0, 6);
    const per = ['1', '100', '1000'].includes(p.per) ? Number(p.per) : 100;
    const update = (next: Row[]) => set({ items: encodeList(next) });
    const res = compareUnit(rows.map((r, i) => ({ label: r[0] || String.fromCharCode(65 + i), price: ratOf(r[1]), amount: ratOf(r[2]), count: isEmpty(r[3]) ? rat(1n) : ratOf(r[3]) })));
    const best = res.find((r) => r.best);
    const perText = (r: (typeof res)[number]) => (r.perUnit ? `${fmtRat(mul(r.perUnit, rat(BigInt(per))), 2)}円` : '—');
    const summary = [`${per}${unit}あたりの価格`, ...res.map((r) => `${r.label}: ${perText(r)}${r.best ? '（いちばんお得）' : r.diffPct ? `（+${fmtRat(r.diffPct, 1)}%）` : ''}`)].join('\n');
    return (
      <div class="tool-grid">
        <div class="inputs">
          <div class="row2">
            <div class="field">
              <label class="field-label" for="unit">
                単位
              </label>
              <input id="unit" class="text" type="text" value={unit} onInput={(e) => set({ unit: (e.target as HTMLInputElement).value.slice(0, 6) })} list="unit-list" />
              <datalist id="unit-list">
                {['g', 'ml', '枚', '個', 'm', '回'].map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
            <Segmented label="比べる量" value={String(per)} onChange={(v) => set({ per: v })} options={['1', '100', '1000'].map((v) => ({ value: v, label: `${v}${unit}あたり` }))} />
          </div>
          <fieldset class="items">
            <legend class="field-label">商品（価格・内容量・個数）</legend>
            {rows.map((r, i) => (
              <div class="item-row tanka-row" key={i}>
                <input class="item-name" type="text" aria-label={`商品 ${i + 1} の名前`} value={r[0]} placeholder={String.fromCharCode(65 + i)} onInput={(e) => update(rows.map((x, j) => (j === i ? [(e.target as HTMLInputElement).value.slice(0, 20), x[1], x[2], x[3]] : x)))} />
                <NumField hideLabel label={`商品 ${i + 1} の価格`} placeholder="価格" value={r[1]} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], v, x[2], x[3]] : x)))} unit="円" width="narrow" />
                <NumField hideLabel label={`商品 ${i + 1} の内容量`} placeholder="内容量" kind="dec" value={r[2]} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], x[1], v, x[3]] : x)))} unit={unit} width="narrow" />
                <NumField hideLabel label={`商品 ${i + 1} の個数`} placeholder="個数" kind="int" value={r[3]} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], x[1], x[2], v] : x)))} unit="個" width="narrow" />
                <RowButton icon="minus" label={`商品 ${i + 1} を削除`} disabled={rows.length <= 1} onClick={() => update(rows.filter((_, j) => j !== i))} />
              </div>
            ))}
            <RowButton icon="plus" label="商品を追加" disabled={rows.length >= 20} onClick={() => update([...rows, ['', '', '', '1']])} />
          </fieldset>
          <p class="hint">「6 本入り 500ml」なら内容量 500・個数 6。価格は税込どうし・税抜どうしでそろえて比べてください。</p>
        </div>
        <ResultCard label="いちばんお得" big={best ? best.label : '—'} sub={best ? `${per}${unit}あたり ${perText(best)}` : '2 つ以上の商品の価格と内容量を入れてください'} tone={best ? 'ok' : 'muted'} peek={best ? `お得: ${best.label}` : undefined} summary={summary}>
          <Lines
            label={`${per}${unit}あたりの価格`}
            items={res.map((r) => [r.label, perText(r), { strong: r.best, note: r.best ? 'いちばんお得' : r.diffPct ? `最安より ${fmtRat(r.diffPct, 1)}% 高い` : undefined }])}
          />
        </ResultCard>
      </div>
    );
  },
};
