import { WARIKAN_MODE_LABEL, warikan, type WarikanMode } from '../lib/convert.ts';
import { comma, yen } from '../lib/num.ts';
import { decodeList, encodeList } from '../lib/storage.ts';
import { Lines, NumField, ResultCard, RowButton, Segmented } from '../components/ui.tsx';
import { intOf, ratOf, yenOf, type ToolDef } from './types.ts';

type Row = [string, string, string];
const MODES = Object.keys(WARIKAN_MODE_LABEL) as WarikanMode[];

export const warikanTool: ToolDef = {
  id: 'warikan',
  defaults: () => ({ total: '25000', unit: '100', wm: 'collect-more', groups: encodeList([['参加者', '5', '1']]) }),
  View: ({ p, set }) => {
    const rows = decodeList(p.groups, 3) as Row[];
    const total = Math.max(0, yenOf(p.total));
    const unit = ['1', '10', '100', '500', '1000'].includes(p.unit) ? Number(p.unit) : 100;
    const wm: WarikanMode = MODES.includes(p.wm as WarikanMode) ? (p.wm as WarikanMode) : 'collect-more';
    const update = (next: Row[]) => set({ groups: encodeList(next) });
    const groups = rows.map((r, i) => {
      const w = ratOf(r[2] || '1');
      return { label: r[0] || `グループ ${i + 1}`, count: intOf(r[1], 0, 0, 999), weight10: Math.max(0, Math.round((Number(w.n) / Number(w.d)) * 10)) };
    });
    const res = warikan(total, groups, unit, wm);
    const multi = res.perPerson.length > 1;
    const first = res.perPerson[0];
    const big = !first ? '—' : multi ? res.perPerson.map((g) => `${g.label} ${yen(g.amount)}`).join(' ／ ') : `1 人 ${yen(first.amount)}`;
    const diffText = res.diff > 0 ? `${yen(res.diff)} 余る（幹事へ）` : res.diff < 0 ? `${yen(-res.diff)} 足りない（幹事が負担）` : 'ぴったり';
    const summary = [`合計 ${yen(total)}・${res.people} 人`, ...res.perPerson.map((g) => `${g.label}: 1 人 ${yen(g.amount)} × ${g.count} 人`), wm === 'exact' && res.exactExtra ? `うち ${res.exactExtra} 人は 1 円多く` : `集める額 ${yen(res.collected)}（${diffText}）`].join('\n');
    return (
      <div class="tool-grid">
        <div class="inputs">
          <NumField id="total" label="合計金額" value={p.total} onChange={(v) => set({ total: v })} unit="円" step={1000} hint="「12800+4500」のように足し算もできます" />
          <fieldset class="items">
            <legend class="field-label">参加者（人数・払う比率）</legend>
            {rows.map((r, i) => (
              <div class="item-row warikan-row" key={i}>
                <input class="item-name" type="text" aria-label={`グループ ${i + 1} の名前`} value={r[0]} placeholder={`グループ ${i + 1}`} onInput={(e) => update(rows.map((x, j) => (j === i ? [(e.target as HTMLInputElement).value.slice(0, 20), x[1], x[2]] : x)))} />
                <NumField hideLabel label={`グループ ${i + 1} の人数`} kind="int" value={r[1]} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], v, x[2]] : x)))} unit="人" min={0} max={999} width="narrow" />
                <NumField hideLabel label={`グループ ${i + 1} の比率`} kind="dec" value={r[2]} onChange={(v) => update(rows.map((x, j) => (j === i ? [x[0], x[1], v] : x)))} unit="倍" width="narrow" step={0.5} placeholder="1" />
                <RowButton icon="minus" label={`グループ ${i + 1} を削除`} disabled={rows.length <= 1} onClick={() => update(rows.filter((_, j) => j !== i))} />
              </div>
            ))}
            <RowButton icon="plus" label="傾斜をつける（グループを追加）" disabled={rows.length >= 10} onClick={() => update([...rows, [rows.length === 1 ? '多めに払う人' : '', '1', '1.5']])} />
          </fieldset>
          <Segmented label="集める単位" value={String(unit)} onChange={(v) => set({ unit: v })} options={['1', '10', '100', '500', '1000'].map((v) => ({ value: v, label: `${comma(Number(v))}円` }))} />
          <Segmented label="端数の扱い" value={wm} onChange={(v) => set({ wm: v })} options={MODES.map((m) => ({ value: m, label: WARIKAN_MODE_LABEL[m] }))} />
        </div>
        <ResultCard label={multi ? '1 人あたり（グループごと）' : '1 人あたり'} big={big} tone={first ? undefined : 'muted'} sub={first ? (wm === 'exact' ? (res.exactExtra ? `${res.exactExtra} 人だけ 1 円多く払うとぴったり` : 'ぴったり割り切れます') : `集める額 ${yen(res.collected)}・${diffText}`) : '人数を入れてください'} peek={first ? big : undefined} summary={summary}>
          <Lines
            items={[
              ...res.perPerson.map((g): Parameters<typeof Lines>[0]['items'][number] => [`${g.label}（${g.count} 人）`, `${yen(g.amount)} × ${g.count} = ${yen(g.amount * g.count)}`, { copy: String(g.amount) }]),
              ['集める額', yen(res.collected), { strong: true, sep: true }],
              ['合計金額', yen(total)],
              ['過不足', res.diff === 0 ? '0円' : res.diff > 0 ? `+${yen(res.diff)}` : `−${yen(-res.diff)}`],
            ]}
          />
        </ResultCard>
      </div>
    );
  },
};
