import { useState } from 'preact/hooks';
import { METHOD_LABEL, burdenRatio, equalPayment, maxPrincipal, schedule, scheduleCsv, yearly, type Method } from '../lib/loan.ts';
import { comma, fmtRat, mul, rat, yen, yenJa, signedYen } from '../lib/num.ts';
import { FLAT35_RATIO, OTHER_BASIS } from '../config/rates.ts';
import { BasisTable, Ico, Lines, Note, NumField, ResultCard, Segmented, useActions } from '../components/ui.tsx';
import { intOf, isEmpty, ratOf, yenOf, type ToolDef, type ToolProps } from './types.ts';

const ym = (months: number) => `${Math.floor(months / 12)} 年${months % 12 ? ` ${months % 12} か月` : ''}`;
const methodOf = (v: string | undefined): Method => (v === 'equal-principal' ? v : 'equal-payment');

function Pay({ p, set }: ToolProps) {
  const a = useActions();
  const [view, setView] = useState<'year' | 'month'>('year');
  const principal = Math.max(0, yenOf(p.p));
  const rate = ratOf(p.r);
  const years = intOf(p.y, 35, 1, 50);
  const months = years * 12;
  const meth = methodOf(p.meth);
  const ppa = isEmpty(p.ppa) ? 0 : Math.max(0, yenOf(p.ppa));
  const ppm = intOf(p.ppm, 60, 1, months);
  const ppt = p.ppt === 'reduce' ? 'reduce' : 'shorten';
  const badRate = rate.n < 0n || rate.n > rate.d * 30n;
  const base = schedule(principal, badRate ? rat(0n) : rate, months, meth);
  const s = ppa > 0 ? schedule(principal, badRate ? rat(0n) : rate, months, meth, [{ month: ppm, amount: ppa, type: ppt }]) : base;
  const saved = base.totalInterest - s.totalInterest;
  const after = s.rows[ppm] ?? null; // 繰上げ返済の翌月
  const rows = view === 'year' ? null : s.rows;
  const ys = yearly(s.rows);
  const big = meth === 'equal-payment' ? yen(s.firstPayment) : `${yen(s.firstPayment)} → ${yen(s.lastPayment)}`;
  const summary = [
    `借入 ${yenJa(principal)}・年利 ${fmtRat(rate, 3)}%・${years} 年・${METHOD_LABEL[meth]}`,
    `毎月の返済額 ${meth === 'equal-payment' ? yen(s.firstPayment) : `${yen(s.firstPayment)}（初回）〜${yen(s.lastPayment)}（最終回）`}`,
    `総返済額 ${yen(s.totalPayment)}（うち利息 ${yen(s.totalInterest)}）`,
    ppa > 0 ? `${ppm} 回目に ${yen(ppa)} 繰上げ返済（${ppt === 'shorten' ? '期間短縮型' : '返済額軽減型'}）: 利息 ${yen(saved)} 減・期間 ${ym(s.months)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <NumField id="p" label="借入額" value={p.p} onChange={(v) => set({ p: v })} unit="円" step={1_000_000} chips={['10000000', '30000000', '40000000', '50000000'].map((v) => ({ label: `${Number(v) / 10_000}万`, value: v }))} hint="「3500万」のようにも入力できます" />
        <div class="row2">
          <NumField id="r" label="金利（年）" kind="dec" value={p.r} onChange={(v) => set({ r: v })} unit="%" step={0.1} width="narrow" />
          <NumField id="y" label="返済期間" kind="int" value={p.y} onChange={(v) => set({ y: v })} unit="年" min={1} max={50} width="narrow" />
        </div>
        <Segmented label="返済方法" value={meth} onChange={(v) => set({ meth: v })} options={(Object.keys(METHOD_LABEL) as Method[]).map((m) => ({ value: m, label: METHOD_LABEL[m] }))} />
        <fieldset class="prepay">
          <legend class="field-label">繰上げ返済（任意）</legend>
          <div class="row2">
            <NumField id="ppa" label="繰上げ返済する額" value={p.ppa} onChange={(v) => set({ ppa: v })} unit="円" placeholder="なし" width="narrow" step={100_000} />
            <NumField id="ppm" label="何回目のあとに" kind="int" value={p.ppm} onChange={(v) => set({ ppm: v })} unit="回目" min={1} max={months} width="narrow" step={12} hint={`${ym(ppm)}後`} />
          </div>
          <Segmented
            label="繰上げ返済の種類"
            value={ppt}
            onChange={(v) => set({ ppt: v })}
            options={[
              { value: 'shorten', label: '期間短縮型' },
              { value: 'reduce', label: '返済額軽減型' },
            ]}
          />
        </fieldset>
      </div>
      <ResultCard
        label={meth === 'equal-payment' ? '毎月の返済額' : '毎月の返済額（初回 → 最終回）'}
        big={badRate ? '—' : big}
        tone={badRate ? 'error' : undefined}
        sub={`総返済額 ${yenJa(s.totalPayment)}（利息 ${yenJa(s.totalInterest)}）`}
        peek={`毎月 ${yen(s.firstPayment)}`}
        summary={summary}
        extra={
          <button type="button" class="btn" data-testid="csv" onClick={() => a.download(`loan-${principal}-${fmtRat(rate, 3)}pct-${years}y.csv`, scheduleCsv(s.rows), 'text/csv;charset=utf-8')}>
            <Ico name="download" /> 返済表 CSV
          </button>
        }
      >
        {badRate && <p class="aside">金利は 0〜30% の範囲で入力してください。</p>}
        <Lines
          items={[
            ['借入額', yen(principal)],
            ['利息の合計', yen(s.totalInterest), { copy: String(s.totalInterest) }],
            ['総返済額', yen(s.totalPayment), { strong: true, copy: String(s.totalPayment) }],
            ['返済回数', `${s.months} 回（${ym(s.months)}）`],
            meth === 'equal-payment' && s.lastPayment !== s.firstPayment && ['最終回', yen(s.lastPayment), { note: '端数の精算' }],
          ]}
        />
        {ppa > 0 && (
          <div class="compare" data-testid="prepay-result">
            <p class="compare-h">繰上げ返済の効果（{ppt === 'shorten' ? '期間短縮型' : '返済額軽減型'}）</p>
            <Lines
              items={[
                ['減る利息', yen(saved), { strong: true }],
                ppt === 'shorten'
                  ? ['短くなる期間', ym(base.months - s.months), { note: `完済まで ${ym(s.months)}` }]
                  : ['繰上げ後の毎月の返済額', after ? `${yen(after.payment)}（${signedYen(after.payment - (base.rows[ppm]?.payment ?? after.payment))}）` : '—'],
                ['総返済額', `${yen(s.totalPayment)}（${signedYen(s.totalPayment - base.totalPayment)}）`],
              ]}
            />
          </div>
        )}
      </ResultCard>
      <section class="table-block" aria-labelledby="sched-h">
        <div class="table-head">
          <h3 id="sched-h">返済表</h3>
          <Segmented small label="返済表の表示" hideLabel value={view} onChange={setView} options={[{ value: 'year', label: '年ごと' }, { value: 'month', label: '月ごと' }]} />
        </div>
        <div class="table-wrap scroll" tabIndex={0} role="region" aria-labelledby="sched-h">
          <table class="num-table" data-testid="schedule">
            <thead>
              <tr>
                <th scope="col">{rows ? '回' : '年'}</th>
                <th scope="col">返済額</th>
                <th scope="col">元金</th>
                <th scope="col">利息</th>
                {ppa > 0 && <th scope="col">繰上げ</th>}
                <th scope="col">残高</th>
              </tr>
            </thead>
            <tbody>
              {rows
                ? rows.map((r) => (
                    <tr key={r.no}>
                      <th scope="row">{r.no}</th>
                      <td>{comma(r.payment)}</td>
                      <td>{comma(r.principal)}</td>
                      <td>{comma(r.interest)}</td>
                      {ppa > 0 && <td>{r.prepay ? comma(r.prepay) : ''}</td>}
                      <td>{comma(r.balance)}</td>
                    </tr>
                  ))
                : ys.map((r) => (
                    <tr key={r.year}>
                      <th scope="row">{r.year} 年目</th>
                      <td>{comma(r.payment)}</td>
                      <td>{comma(r.principal)}</td>
                      <td>{comma(r.interest)}</td>
                      {ppa > 0 && <td>{r.prepay ? comma(r.prepay) : ''}</td>}
                      <td>{comma(r.balance)}</td>
                    </tr>
                  ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">合計</th>
                <td>{comma(s.totalPayment - s.rows.reduce((x, r) => x + r.prepay, 0))}</td>
                <td>{comma(s.rows.reduce((x, r) => x + r.principal, 0))}</td>
                <td>{comma(s.totalInterest)}</td>
                {ppa > 0 && <td>{comma(s.rows.reduce((x, r) => x + r.prepay, 0))}</td>}
                <td>0</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p class="hint">単位: 円。利息は毎月「残高 × 年利 ÷ 12」の 1 円未満切り捨て、元利均等の返済額は 1 円未満切り捨てで、最終回に端数を精算します。</p>
      </section>
    </div>
  );
}

function Max({ p, set }: ToolProps) {
  const fromIncome = p.from === 'income';
  const rate = ratOf(p.r);
  const years = intOf(p.y, 35, 1, 50);
  const inc = Math.max(0, yenOf(p.inc));
  const defRatio = (FLAT35_RATIO.find((x) => inc < x.under) ?? FLAT35_RATIO[1]).pct;
  const ratio = isEmpty(p.ratio) ? rat(BigInt(defRatio)) : ratOf(p.ratio);
  const other = Math.max(0, yenOf(p.other));
  const budget = fromIncome ? Math.max(0, Number((BigInt(inc) * ratio.n) / (ratio.d * 1200n)) - other) : Math.max(0, yenOf(p.budget));
  const max = maxPrincipal(budget, rate, years * 12);
  const pay = equalPayment(max, rate, years * 12);
  const summary = `毎月 ${yen(budget)}・年利 ${fmtRat(rate, 3)}%・${years} 年（元利均等）→ 借入可能額の目安 ${yenJa(max)}`;
  return (
    <div class="tool-grid">
      <div class="inputs">
        <Segmented
          label="何から計算しますか"
          value={fromIncome ? 'income' : 'budget'}
          onChange={(v) => set({ from: v })}
          options={[
            { value: 'budget', label: '毎月の返済額' },
            { value: 'income', label: '年収と返済負担率' },
          ]}
        />
        {fromIncome ? (
          <>
            <NumField id="inc" label="年収（額面）" value={p.inc} onChange={(v) => set({ inc: v })} unit="円" step={100_000} />
            <NumField id="ratio" label="返済負担率" kind="dec" value={p.ratio} onChange={(v) => set({ ratio: v })} unit="%" placeholder={String(defRatio)} hint={`空欄なら ${defRatio}%（フラット 35 の基準: 年収 400 万円未満 30%・以上 35%）。無理のない目安は 20〜25% と言われます`} chips={['20', '25', '30', '35'].map((v) => ({ label: `${v}%`, value: v }))} />
            <NumField id="other" label="ほかのローンの毎月の返済（車・カードなど）" value={p.other} onChange={(v) => set({ other: v })} unit="円" placeholder="0" />
          </>
        ) : (
          <NumField id="budget" label="毎月の返済額（予算）" value={p.budget} onChange={(v) => set({ budget: v })} unit="円" step={5_000} chips={['80000', '100000', '120000', '150000'].map((v) => ({ label: `${Number(v) / 10_000}万`, value: v }))} />
        )}
        <div class="row2">
          <NumField id="r" label="金利（年）" kind="dec" value={p.r} onChange={(v) => set({ r: v })} unit="%" step={0.1} width="narrow" />
          <NumField id="y" label="返済期間" kind="int" value={p.y} onChange={(v) => set({ y: v })} unit="年" min={1} max={50} width="narrow" />
        </div>
      </div>
      <ResultCard label="借入可能額の目安" big={yenJa(max)} sub={`毎月 ${yen(pay)}・総返済額 ${yenJa(pay * years * 12)}`} peek={`借入可能額 ${yenJa(max)}`} summary={summary}>
        <Lines
          items={[
            fromIncome && ['年間の返済額の上限', `${yen(budget * 12)}（年収の ${fmtRat(ratio, 1)}%${other ? ` − ほかのローン` : ''}）`],
            ['毎月の返済額', yen(budget)],
            ['借入可能額', yen(max), { strong: true, copy: String(max) }],
            fromIncome && inc > 0 && ['年収に対する倍率', `${fmtRat(rat(BigInt(max), BigInt(inc)), 1)} 倍`],
            !fromIncome && ['返済負担率（年収 500 万円なら）', `${fmtRat(mul(burdenRatio(budget, 5_000_000), rat(100n)), 1)}%`],
          ]}
        />
        <Note>金融機関の審査では、実際の金利より高い「審査金利」（3〜4% 程度）で計算することがあります。金利を変えて比べてみてください。</Note>
      </ResultCard>
    </div>
  );
}

export const loan: ToolDef = {
  id: 'loan',
  defaults: () => ({ mode: 'pay', p: '30000000', r: '1.5', y: '35', meth: 'equal-payment', ppa: '', ppm: '60', ppt: 'shorten', from: 'budget', budget: '100000', inc: '5000000', ratio: '', other: '' }),
  View: (props) => (
    <>
      <Segmented
        label="計算のしかた"
        hideLabel
        value={props.p.mode === 'max' ? 'max' : 'pay'}
        onChange={(v) => props.set({ mode: v })}
        options={[
          { value: 'pay', label: '返済額・返済表' },
          { value: 'max', label: '借入可能額' },
        ]}
      />
      {props.p.mode === 'max' ? <Max {...props} /> : <Pay {...props} />}
      <BasisTable caption="計算の前提（ローン）" rows={OTHER_BASIS.filter((b) => b.label.includes('借入'))} />
    </>
  ),
};
