import { monthsToTarget, requiredMonthly, ruleOf72, simulate } from '../lib/savings.ts';
import { comma, fmtRat, yen, yenJa } from '../lib/num.ts';
import { OTHER_BASIS } from '../config/rates.ts';
import { SavingsChart } from '../components/Chart.tsx';
import { BasisTable, Lines, Note, NumField, ResultCard, Segmented, Toggle } from '../components/ui.tsx';
import { intOf, isEmpty, ratOf, yenOf, type ToolDef, type ToolProps } from './types.ts';

const ym = (m: number) => `${Math.floor(m / 12)} 年${m % 12 ? ` ${m % 12} か月` : ''}`;

function Common({ p, set }: ToolProps) {
  return (
    <>
      <div class="row2">
        <NumField id="r" label="想定利回り（年）" kind="dec" value={p.r} onChange={(v) => set({ r: v })} unit="%" step={0.5} width="narrow" chips={['1', '3', '5'].map((v) => ({ label: `${v}%`, value: v }))} />
        <NumField id="y" label="積立期間" kind="int" value={p.y} onChange={(v) => set({ y: v })} unit="年" min={1} max={60} width="narrow" chips={['10', '20', '30'].map((v) => ({ label: `${v}年`, value: v }))} />
      </div>
      <NumField id="ini" label="はじめにある額（初期投資）" value={p.ini} onChange={(v) => set({ ini: v })} unit="円" placeholder="0" step={100_000} />
      <details class="more" open={!isEmpty(p.inf) || !isEmpty(p.up) || p.tax === 'taxable'}>
        <summary>インフレ・税金・増額</summary>
        <NumField id="inf" label="インフレ率（年）" kind="dec" value={p.inf} onChange={(v) => set({ inf: v })} unit="%" placeholder="考えない" hint="物価が毎年この割合で上がるとして、将来の残高を今のお金の価値に直します" chips={['1', '2'].map((v) => ({ label: `${v}%`, value: v }))} />
        <NumField id="up" label="毎年の積立額の増額" value={p.up} onChange={(v) => set({ up: v })} unit="円/月" placeholder="0" step={1000} />
        <Toggle label="運用益に税金（20.315%）がかかる口座" hint="オフ: NISA など非課税。オン: 一般・特定口座（最後にまとめて課税する簡易計算）" checked={p.tax === 'taxable'} onChange={(v) => set({ tax: v ? 'taxable' : 'nisa' })} />
      </details>
    </>
  );
}

function YearTable({ rows, real }: { rows: ReturnType<typeof simulate>['rows']; real: boolean }) {
  return (
    <details class="table-block">
      <summary>年ごとの表を見る</summary>
      <div class="table-wrap scroll" tabIndex={0} role="region" aria-label="年ごとの残高の表">
        <table class="num-table" data-testid="savings-table">
          <thead>
            <tr>
              <th scope="col">年</th>
              <th scope="col">元本</th>
              <th scope="col">運用益</th>
              <th scope="col">残高</th>
              {real && <th scope="col">今の価値</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.year}>
                <th scope="row">{r.year}</th>
                <td>{comma(r.contributed)}</td>
                <td>{comma(r.gain)}</td>
                <td>{comma(r.balance)}</td>
                {real && <td>{r.real === null ? '' : comma(r.real)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Sim(props: ToolProps) {
  const { p, set } = props;
  const rate = ratOf(p.r);
  const years = intOf(p.y, 20, 1, 60);
  const infl = isEmpty(p.inf) ? null : ratOf(p.inf);
  const r = simulate({ initial: Math.max(0, yenOf(p.ini)), monthly: Math.max(0, yenOf(p.mon)), annualPct: rate, years, inflationPct: infl, taxable: p.tax === 'taxable', stepUp: Math.max(0, yenOf(p.up)) });
  const final = p.tax === 'taxable' ? r.afterTax : r.balance;
  const doubling = ruleOf72(rate);
  const summary = [
    `毎月 ${yen(yenOf(p.mon))}・年 ${fmtRat(rate, 2)}%・${years} 年 → ${yenJa(final)}${p.tax === 'taxable' ? '（税引後）' : ''}`,
    `元本 ${yenJa(r.contributed)}・運用益 ${yenJa(r.gain)}${r.tax ? `・税金 ${yenJa(r.tax)}` : ''}`,
    r.real !== null ? `インフレ ${fmtRat(infl!, 2)}% を考えた今の価値 ${yenJa(r.real)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <NumField id="mon" label="毎月の積立額" value={p.mon} onChange={(v) => set({ mon: v })} unit="円" step={1000} chips={['10000', '30000', '50000', '100000'].map((v) => ({ label: `${Number(v) / 10_000}万`, value: v }))} />
        <Common {...props} />
      </div>
      <ResultCard label={`${years} 年後の資産額${p.tax === 'taxable' ? '（税引後）' : ''}`} big={yenJa(final)} sub={`元本 ${yenJa(r.contributed)} ＋ 運用益 ${yenJa(r.gain)}`} peek={`${years} 年後 ${yenJa(final)}`} summary={summary}>
        <Lines
          items={[
            ['積み立てた元本', yen(r.contributed)],
            ['運用益', yen(r.gain), { note: r.contributed > 0 ? `元本の ${fmtRat({ n: BigInt(r.gain) * 100n, d: BigInt(r.contributed) }, 1)}%` : undefined }],
            r.tax > 0 && ['税金（20.315%）', `−${yen(r.tax)}`, { minus: true }],
            ['最終的な資産額', yen(final), { strong: true, sep: true, copy: String(final) }],
            r.real !== null && ['今の価値に直すと', yen(r.real), { note: `インフレ ${fmtRat(infl!, 2)}%/年` }],
            doubling && ['一括投資が 2 倍になる目安', `約 ${fmtRat(doubling, 1)} 年`, { note: '72 の法則' }],
          ]}
        />
      </ResultCard>
      <div class="wide">
        <SavingsChart rows={r.rows} />
        <YearTable rows={r.rows} real={r.real !== null} />
        <Note>毎月はじめに積み立て、月ごとに「残高 × 年利 ÷ 12」の運用益がつく（月複利）として計算しています。実際の運用では値動きがあり、利回りは保証されません。</Note>
      </div>
    </div>
  );
}

function Goal(props: ToolProps) {
  const { p, set } = props;
  const rate = ratOf(p.r);
  const years = intOf(p.y, 20, 1, 60);
  const goal = Math.max(0, yenOf(p.goal));
  const base = { initial: Math.max(0, yenOf(p.ini)), annualPct: rate, years, inflationPct: isEmpty(p.inf) ? null : ratOf(p.inf), taxable: p.tax === 'taxable', stepUp: Math.max(0, yenOf(p.up)) };
  const need = requiredMonthly(goal, base);
  const sim = need !== null ? simulate({ ...base, monthly: need }) : null;
  const mon = Math.max(0, yenOf(p.mon));
  const when = monthsToTarget(goal, { ...base, monthly: mon });
  const summary = need !== null ? `${years} 年で ${yenJa(goal)} → 毎月 ${yen(need)}（年 ${fmtRat(rate, 2)}%）` : '';
  return (
    <div class="tool-grid">
      <div class="inputs">
        <NumField id="goal" label="目標額" value={p.goal} onChange={(v) => set({ goal: v })} unit="円" step={1_000_000} chips={['5000000', '10000000', '20000000', '30000000'].map((v) => ({ label: `${Number(v) / 10_000}万`, value: v }))} />
        <Common {...props} />
        <NumField id="mon" label="（比較）今の毎月の積立額" value={p.mon} onChange={(v) => set({ mon: v })} unit="円" step={1000} hint="この額で続けたら目標まで何年かかるかも表示します" />
      </div>
      <ResultCard label="必要な毎月の積立額" big={need === null ? '—' : yen(need)} tone={need === null ? 'error' : undefined} sub={sim ? `元本 ${yenJa(sim.contributed)}・運用益 ${yenJa(sim.gain)}` : undefined} peek={need !== null ? `毎月 ${yen(need)}` : undefined} summary={summary}>
        <Lines
          items={[
            ['目標額', yen(goal)],
            ['期間', `${years} 年`],
            need !== null && ['必要な毎月の積立額', yen(need), { strong: true, copy: String(need) }],
            ['今の積立額で届くまで', mon > 0 || base.initial > 0 ? (when === null ? '100 年以内には届きません' : ym(when)) : '—', { note: mon > 0 ? `毎月 ${yen(mon)} の場合` : undefined }],
          ]}
        />
      </ResultCard>
      {sim && (
        <div class="wide">
          <SavingsChart rows={sim.rows} />
          <YearTable rows={sim.rows} real={sim.real !== null} />
        </div>
      )}
    </div>
  );
}

export const tsumitate: ToolDef = {
  id: 'tsumitate',
  defaults: () => ({ mode: 'sim', ini: '', mon: '30000', r: '3', y: '20', inf: '', tax: 'nisa', goal: '10000000', up: '' }),
  View: (props) => (
    <>
      <Segmented
        label="計算のしかた"
        hideLabel
        value={props.p.mode === 'goal' ? 'goal' : 'sim'}
        onChange={(v) => props.set({ mode: v })}
        options={[
          { value: 'sim', label: '将来いくらになる？' },
          { value: 'goal', label: '目標額から逆算' },
        ]}
      />
      {props.p.mode === 'goal' ? <Goal {...props} /> : <Sim {...props} />}
      <BasisTable caption="計算の前提（積立）" rows={OTHER_BASIS.filter((b) => b.label.includes('運用益'))} />
    </>
  ),
};
