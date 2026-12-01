import { WAGE_LABEL, convertWage, daysInYear, prorate, splitByMonth, type WageUnit } from '../lib/convert.ts';
import { ROUNDING_LABEL, fmtRat, rat, roundRat, yen } from '../lib/num.ts';
import { Lines, NumField, ResultCard, Segmented, Select } from '../components/ui.tsx';
import { ROUNDING_OPTIONS, intOf, isEmpty, ratOf, roundingOf, yenOf, type ToolDef, type ToolProps } from './types.ts';

const UNITS = Object.keys(WAGE_LABEL) as WageUnit[];
const unitOf = (v: string | undefined): WageUnit => (UNITS.includes(v as WageUnit) ? (v as WageUnit) : 'hourly');

function Wage({ p, set }: ToolProps) {
  const unit = unitOf(p.unit);
  const h = isEmpty(p.h) ? rat(8n) : ratOf(p.h);
  const d = isEmpty(p.d) ? rat(20n) : ratOf(p.d);
  const bm = ratOf(p.bm);
  const r = convertWage({ amount: ratOf(p.amt), unit, hoursPerDay: h, daysPerMonth: d, bonusMonths: bm });
  const v = (u: WageUnit) => (u === 'hourly' ? `${fmtRat(r.hourly, 1)}円` : yen(roundRat(r[u], 'round')));
  const targets = UNITS.filter((u) => u !== unit);
  const summary = `${WAGE_LABEL[unit]} ${v(unit)}（1 日 ${fmtRat(h, 2)} 時間・月 ${fmtRat(d, 2)} 日・賞与 ${fmtRat(bm, 2)} か月分）\n${targets.map((u) => `${WAGE_LABEL[u]} ${v(u)}`).join(' ／ ')}`;
  const main: WageUnit = unit === 'hourly' ? 'monthly' : unit === 'annual' ? 'hourly' : unit === 'monthly' ? 'hourly' : 'monthly';
  return (
    <div class="tool-grid">
      <div class="inputs">
        <div class="row2">
          <Select label="元の単位" id="unit" value={unit} onChange={(v) => set({ unit: v })} options={UNITS.map((u) => ({ value: u, label: WAGE_LABEL[u] }))} />
          <NumField id="amt" label={`${WAGE_LABEL[unit]}の額`} kind="dec" value={p.amt} onChange={(v) => set({ amt: v })} unit="円" step={unit === 'hourly' ? 10 : unit === 'daily' ? 100 : 10_000} />
        </div>
        <div class="row3">
          <NumField id="h" label="1 日の労働時間" kind="dec" value={p.h} onChange={(v) => set({ h: v })} unit="時間" placeholder="8" width="narrow" step={0.5} />
          <NumField id="d" label="1 か月の勤務日数" kind="dec" value={p.d} onChange={(v) => set({ d: v })} unit="日" placeholder="20" width="narrow" />
          <NumField id="bm" label="賞与（年）" kind="dec" value={p.bm} onChange={(v) => set({ bm: v })} unit="か月分" placeholder="0" width="narrow" step={0.5} />
        </div>
        <p class="hint">週 5 日勤務なら月 20〜21 日が目安です（年間 245 日 ÷ 12 = 約 20.4 日）。時給・日給は賞与を含めずに換算します。</p>
      </div>
      <ResultCard label={WAGE_LABEL[main]} big={v(main)} sub={`月 ${fmtRat(r.hoursPerMonth, 2)} 時間・年 ${fmtRat(r.hoursPerYear, 1)} 時間の勤務`} peek={`${WAGE_LABEL[main]} ${v(main)}`} summary={summary}>
        <Lines items={UNITS.map((u) => [WAGE_LABEL[u] + (u === 'annual' && bm.n > 0n ? '（賞与込み）' : ''), v(u), { strong: u === unit, copy: v(u).replace(/[円,]/g, '') }])} />
      </ResultCard>
    </div>
  );
}

type Den = 'cal' | '30' | 'work' | 'year';
const DEN_LABEL: Record<Den, string> = { cal: '暦日（その月の日数）', '30': '30 日で割る', work: '勤務日数で割る', year: '年額を 365 日で割る' };

function Hiwari({ p, set }: ToolProps) {
  const den: Den = (['cal', '30', 'work', 'year'] as const).includes(p.den as Den) ? (p.den as Den) : 'cal';
  const amt = Math.max(0, yenOf(p.hamt));
  const rnd = roundingOf(p.rnd);
  let total = 0;
  let detail: Array<[string, string]> = [];
  let formula = '';
  if (den === 'cal') {
    const parts = splitByMonth(p.from ?? '', p.to ?? '');
    detail = parts.map((x) => {
      const v = x.days === x.dim ? amt : prorate(amt, x.days, x.dim, rnd);
      total += v;
      return [`${x.y} 年 ${x.m} 月（${x.days}/${x.dim} 日）`, yen(v)];
    });
    formula = `月額 × 使った日数 ÷ その月の日数（1 か月まるごとの月は月額のまま）`;
  } else if (den === '30') {
    const used = intOf(p.used, 0, 0, 31);
    total = prorate(amt, used, 30, rnd);
    formula = `月額 × ${used} 日 ÷ 30 日`;
  } else if (den === 'work') {
    const used = intOf(p.used, 0, 0, 31);
    const wd = intOf(p.wd, 20, 1, 31);
    total = prorate(amt, used, wd, rnd);
    formula = `月額 × ${used} 日 ÷ ${wd} 日（その月の勤務日数）`;
  } else {
    const used = intOf(p.used, 0, 0, 366);
    const y = /^(\d{4})/.exec(p.from ?? '')?.[1];
    const dy = y ? daysInYear(Number(y)) : 365;
    total = prorate(amt, used, dy, rnd);
    formula = `年額 × ${used} 日 ÷ ${dy} 日`;
  }
  const bad = den === 'cal' && detail.length === 0;
  const summary = `日割り ${yen(total)}（${DEN_LABEL[den]}・${ROUNDING_LABEL[rnd]}）\n${formula}${detail.length > 1 ? `\n${detail.map((d) => d.join(' ')).join('\n')}` : ''}`;
  return (
    <div class="tool-grid">
      <div class="inputs">
        <NumField id="hamt" label={den === 'year' ? '年額' : '月額（家賃・給与・利用料など）'} value={p.hamt} onChange={(v) => set({ hamt: v })} unit="円" step={1000} />
        <Select label="日割りのしかた" id="den" value={den} onChange={(v) => set({ den: v })} options={(Object.keys(DEN_LABEL) as Den[]).map((d) => ({ value: d, label: DEN_LABEL[d] }))} />
        {den === 'cal' ? (
          <div class="row2">
            <div class="field">
              <label class="field-label" for="from">
                開始日
              </label>
              <input id="from" class="date" type="date" value={p.from} onInput={(e) => set({ from: (e.target as HTMLInputElement).value })} />
            </div>
            <div class="field">
              <label class="field-label" for="to">
                終了日（この日を含む）
              </label>
              <input id="to" class="date" type="date" value={p.to} onInput={(e) => set({ to: (e.target as HTMLInputElement).value })} />
            </div>
          </div>
        ) : (
          <div class="row2">
            <NumField id="used" label={den === 'work' ? '勤務した日数' : '日数'} kind="int" value={p.used} onChange={(v) => set({ used: v })} unit="日" min={0} max={den === 'year' ? 366 : 31} width="narrow" />
            {den === 'work' && <NumField id="wd" label="その月の勤務日数" kind="int" value={p.wd} onChange={(v) => set({ wd: v })} unit="日" min={1} max={31} width="narrow" />}
          </div>
        )}
        <Segmented label="1 円未満の端数" value={rnd} onChange={(v) => set({ rnd: v })} options={ROUNDING_OPTIONS} />
      </div>
      <ResultCard label="日割りの金額" big={bad ? '—' : yen(total)} tone={bad ? 'error' : undefined} sub={formula} peek={`日割り ${yen(total)}`} summary={summary}>
        {bad ? <p class="aside">開始日と終了日を入れてください（終了日は開始日以降）。</p> : detail.length > 0 && <Lines items={[...detail.map(([k, v]) => [k, v] as [string, string]), ['合計', yen(total), { strong: true, sep: true, copy: String(total) }]]} />}
        <p class="aside">家賃の日割りは契約書の定め（暦日・30 日など）に従います。給与の日割りは就業規則によって異なります。</p>
      </ResultCard>
    </div>
  );
}

export const kyuyo: ToolDef = {
  id: 'kyuyo',
  defaults: () => ({ mode: 'wage', amt: '1200', unit: 'hourly', h: '8', d: '20', bm: '0', hamt: '80000', den: 'cal', from: '2026-12-10', to: '2026-12-31', used: '10', wd: '20', rnd: 'floor' }),
  View: (props) => (
    <>
      <Segmented
        label="計算のしかた"
        hideLabel
        value={props.p.mode === 'hiwari' ? 'hiwari' : 'wage'}
        onChange={(v) => props.set({ mode: v })}
        options={[
          { value: 'wage', label: '時給⇔月給⇔年収' },
          { value: 'hiwari', label: '日割り・月割り' },
        ]}
      />
      {props.p.mode === 'hiwari' ? <Hiwari {...props} /> : <Wage {...props} />}
    </>
  ),
};
