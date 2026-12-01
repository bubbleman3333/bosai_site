import { useMemo } from 'preact/hooks';
import { JOUGEN, MINWAGE_EXCLUDED, SOURCES } from '../core/config.ts';
import { compareMinWage, convert } from '../core/convert.ts';
import { checkLimits, type MonthHours } from '../core/limit.ts';
import { monthlyAvgHours } from '../core/pay.ts';
import { monthOfData } from '../core/summary.ts';
import { addMonths } from '../core/time.ts';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, Check, Disclaim, fmt, Lines, Note, Num, Seg, Src, yen } from './ui.tsx';
import { yen2 } from './zangyou.tsx';

export function Kansan() {
  return (
    <>
      <Conv />
      <MinWage />
      <Jougen />
      <Disclaim />
    </>
  );
}

function Conv() {
  const [f, setF] = useForm('conv', { from: 'hourly', amount: 1200, dailyHours: 8, daysPerMonth: 20, bonus: 0 });
  const from = f.from as 'hourly' | 'monthly' | 'annual';
  const r = convert(from, f.amount, { dailyHours: f.dailyHours, daysPerMonth: f.daysPerMonth, bonus: f.bonus });
  return (
    <Card title="時給・月給・年収の換算" id="kansan" lead="時給・月給・年収のどれか 1 つから、ほかの金額の目安を出します。求人の比較や、月給から時給を知りたいときに。">
      <Seg
        label="もとにする金額"
        value={from}
        testid="c-from"
        options={[
          { value: 'hourly', label: '時給から' },
          { value: 'monthly', label: '月給から' },
          { value: 'annual', label: '年収から' },
        ]}
        onChange={(v) => setF({ from: v, amount: v === 'hourly' ? 1200 : v === 'monthly' ? 250000 : 4000000 })}
      />
      <div class="grid2">
        <Num label={from === 'hourly' ? '時給' : from === 'monthly' ? '月給（額面）' : '年収（額面）'} value={f.amount} digits={from === 'hourly' ? 2 : 0} unit="円" onChange={(v) => setF({ amount: v })} testid="c-amount" big />
        <Num label="1 日の労働時間" value={f.dailyHours} digits={2} unit="時間" max={24} onChange={(v) => setF({ dailyHours: v })} testid="c-hours" />
        <Num label="1 か月の勤務日数" value={f.daysPerMonth} digits={1} unit="日" max={31} onChange={(v) => setF({ daysPerMonth: v })} testid="c-days" hint="週 5 日なら 20〜21 日が目安" />
        <Num label="賞与（1 年の合計）" value={f.bonus} unit="円" onChange={(v) => setF({ bonus: v })} testid="c-bonus" />
      </div>
      {r ? (
        <div class="result" aria-live="polite">
          <div class="bigs">
            <Big label="時給" value={yen2(Math.round(r.hourly * 100) / 100)} testid="c-hourly" tone={from === 'hourly' ? 'plain' : 'main'} />
            <Big label="月給" value={yen(r.monthly)} testid="c-monthly" tone={from === 'monthly' ? 'plain' : 'main'} />
            <Big label="年収" value={yen(r.annual)} testid="c-annual" tone={from === 'annual' ? 'plain' : 'main'} sub={f.bonus ? `賞与 ${yen(f.bonus)} を含む` : undefined} />
          </div>
          <p class="formula">
            1 か月の労働時間 = {fmt(f.dailyHours, 2)} 時間 × {fmt(f.daysPerMonth, 1)} 日 = {fmt(r.monthHours, 2)} 時間。日給は {yen(r.daily)}。額面（税・社会保険料を引く前）の金額で、残業代は含みません。
          </p>
        </div>
      ) : (
        <Note tone="info">金額と、1 日の労働時間・1 か月の勤務日数を入れてください。</Note>
      )}
    </Card>
  );
}

function MinWage() {
  const { data } = useApp();
  const w = data.wage;
  const [f, setF] = useForm('minwage', { type: 'monthly', amount: 0, excluded: -1, minWage: 0 });
  const type = f.type as 'hourly' | 'daily' | 'monthly';
  const amount = f.amount || (type === 'monthly' ? w.salary : type === 'daily' ? w.daily : w.hourly);
  const excluded = f.excluded >= 0 ? f.excluded : type === 'monthly' ? w.excluded : 0;
  const monthHours = w.avgHours > 0 ? w.avgHours : monthlyAvgHours(w.annualHolidays, w.dailyHours);
  const r = compareMinWage({ type, amount, excluded, dailyHours: w.dailyHours, monthHours, minWage: f.minWage });
  return (
    <Card title="最低賃金との比較" id="saitei" lead="自分の賃金を 1 時間あたりに直して、最低賃金（時間額）と比べます。都道府県ごとの最低賃金は毎年 10 月ごろに変わるので、厚生労働省の一覧で今の額を確かめて入れてください。">
      <Seg
        label="賃金の形"
        value={type}
        testid="s-type"
        options={[
          { value: 'monthly', label: '月給' },
          { value: 'daily', label: '日給' },
          { value: 'hourly', label: '時給' },
        ]}
        onChange={(v) => setF({ type: v, amount: 0, excluded: -1 })}
      />
      <div class="grid2">
        <Num label="最低賃金（時間額）" value={f.minWage} digits={0} unit="円" max={10000} onChange={(v) => setF({ minWage: v })} testid="s-min" hint="働いている都道府県の額（産業別の最低賃金があればその額）" />
        <Num label={type === 'monthly' ? '月給（手当を含む）' : type === 'daily' ? '日給' : '時給'} value={amount} digits={type === 'hourly' ? 2 : 0} unit="円" onChange={(v) => setF({ amount: v })} testid="s-amount" />
        <Num label="比べるときに除く賃金" value={excluded} unit="円" onChange={(v) => setF({ excluded: v })} testid="s-excluded" hint="通勤・家族・精皆勤手当など（下の一覧）" />
      </div>
      <p class="hint">
        {type === 'monthly' && `月平均所定労働時間 ${fmt(monthHours, 2)} 時間で割ります（「残業代」の画面の年間休日と 1 日の所定労働時間から）。`}
        {type === 'daily' && `1 日の所定労働時間 ${fmt(w.dailyHours, 2)} 時間で割ります（「残業代」の画面で変えられます）。`}
      </p>
      <p class="src">
        最低賃金の額: <Src s={SOURCES.saitei} />（このツールには金額を入れていません）
      </p>
      {r ? (
        <div class="result" aria-live="polite">
          <div class="bigs">
            <Big label="1 時間あたり" value={yen2(r.perHour)} testid="s-perhour" />
            <Big label={r.ok ? '最低賃金を上回っています' : '最低賃金を下回っています'} value={`${r.diff >= 0 ? '+' : '−'}${yen2(Math.abs(r.diff))}`} tone={r.ok ? 'good' : 'warn'} testid="s-diff" />
          </div>
          {!r.ok && <Note tone="warn">下回っているときは、まず計算の条件（除く手当・労働時間）を確かめ、会社や労働基準監督署に相談してください。</Note>}
        </div>
      ) : (
        <Note tone="info">最低賃金（時間額）と賃金を入れると比べます。</Note>
      )}
      <details class="mini">
        <summary>最低賃金と比べるときに除く賃金</summary>
        <ul>
          {MINWAGE_EXCLUDED.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

function Jougen() {
  const { data } = useApp();
  const [f, setF] = useForm('jougen', { start: '', ot: [] as number[], hol: [] as number[], henkei: false });
  const start = /^\d{4}-\d{2}$/.test(f.start) ? f.start : addMonths(`${data.month}-01`, -11).slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(`${start}-01`, i).slice(0, 7));
  const vals: MonthHours[] = months.map((_, i) => ({ ot: f.ot[i] ?? 0, hol: f.hol[i] ?? 0 }));
  const r = useMemo(() => checkLimits(vals, f.henkei), [f]);
  const setAt = (key: 'ot' | 'hol', i: number, v: number) => {
    const arr = [...vals.map((x) => x[key])];
    arr[i] = v;
    setF({ [key]: arr, start });
  };
  const fill = () => {
    const ot: number[] = [];
    const hol: number[] = [];
    for (const ym of months) {
      const m = monthOfData(data, ym);
      ot.push(Math.round(((m.total.ot + m.total.ot60) / 60) * 100) / 100);
      hol.push(Math.round((m.total.hol / 60) * 100) / 100);
    }
    setF({ ot, hol, start });
  };
  const anyTc = Object.keys(data.days).length > 0;
  return (
    <Card title="時間外労働の上限（36 協定）" id="jougen" lead="残業や休日出勤をさせるには、会社と労働者の代表が 36（サブロク）協定を結んで届け出ることになっています。協定があっても時間外には上限があります。12 か月の時間を入れて、上限の目安と比べます。">
      <div class="grid2">
        <label class="inline">
          <span>最初の月</span>
          <input type="month" value={start} onInput={(e) => setF({ start: (e.currentTarget as HTMLInputElement).value })} data-testid="j-start" />
        </label>
        <Check label={`1 年単位の変形労働時間制（月 ${JOUGEN.monthHenkei}・年 ${JOUGEN.yearHenkei} 時間）`} checked={f.henkei} onChange={(v) => setF({ henkei: v })} />
      </div>
      {anyTc && (
        <button type="button" class="btn small" onClick={fill} data-testid="j-fill">
          タイムカードの記録から入れる
        </button>
      )}
      <div class="table-wrap" tabIndex={0} role="region" aria-label="12 か月の時間外・休日労働">
        <table class="lines j-table nowrap-th">
          <caption class="sr-only">12 か月の時間外・休日労働の時間</caption>
          <thead>
            <tr>
              <th scope="col">月</th>
              <th scope="col">時間外（時間）</th>
              <th scope="col">休日労働（時間）</th>
              <th scope="col">合計</th>
            </tr>
          </thead>
          <tbody>
            {months.map((ym, i) => {
              const [y, m] = ym.split('-').map(Number);
              const sum = vals[i].ot + vals[i].hol;
              return (
                <tr key={ym} class={sum >= JOUGEN.specialMonth ? 'bad-row' : vals[i].ot > (f.henkei ? JOUGEN.monthHenkei : JOUGEN.month) ? 'warn-row' : ''}>
                  <th scope="row">
                    {y}/{m}
                  </th>
                  <td>
                    <input class="tc-in" inputMode="decimal" aria-label={`${y}年${m}月の時間外`} value={vals[i].ot || ''} placeholder="0" onChange={(e) => setAt('ot', i, Math.max(0, Number((e.currentTarget as HTMLInputElement).value.replace(/[^\d.]/g, '')) || 0))} data-testid={`j-ot-${i}`} />
                  </td>
                  <td>
                    <input class="tc-in" inputMode="decimal" aria-label={`${y}年${m}月の休日労働`} value={vals[i].hol || ''} placeholder="0" onChange={(e) => setAt('hol', i, Math.max(0, Number((e.currentTarget as HTMLInputElement).value.replace(/[^\d.]/g, '')) || 0))} data-testid={`j-hol-${i}`} />
                  </td>
                  <td class="num">{fmt(sum, 2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3 class="sub-h">原則（特別条項がない場合）</h3>
      <ul class="checks" data-testid="j-basic">
        {r.basic.map((c) => (
          <li key={c.id} class={c.ok ? 'ok' : 'ng'}>
            <span class="mark" aria-hidden="true">
              {c.ok ? '○' : '×'}
            </span>
            <span>
              {c.label}
              <span class="sr-only">{c.ok ? '（範囲内）' : '（超えています）'}</span>
              <span class="detail">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <h3 class="sub-h">特別条項がある場合（臨時的な特別の事情があるときだけ）</h3>
      <ul class="checks" data-testid="j-special">
        {r.special.map((c) => (
          <li key={c.id} class={c.ok ? 'ok' : 'ng'}>
            <span class="mark" aria-hidden="true">
              {c.ok ? '○' : '×'}
            </span>
            <span>
              {c.label}
              <span class="sr-only">{c.ok ? '（範囲内）' : '（超えています）'}</span>
              <span class="detail">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <Lines
        caption="1 年の集計"
        rows={[
          { label: '時間外の 1 年の合計', value: `${fmt(r.yearOT, 2)} 時間` },
          { label: `時間外が ${f.henkei ? JOUGEN.monthHenkei : JOUGEN.month} 時間を超えた月`, value: `${r.over45} 回` },
          { label: '時間外＋休日のいちばん多い月', value: `${fmt(r.maxMonth, 2)} 時間` },
        ]}
      />
      <ul class="notes">
        <li>時間外＋休日労働が「月 100 時間未満」「2〜6 か月平均 80 時間以内」は、特別条項の有無にかかわらず守る決まりとされています。</li>
        <li>建設の事業・自動車の運転・医師などは 2024 年 4 月から別の上限があり、新しい技術・商品の研究開発は上限の対象外です。ここでは一般の場合だけを扱います。</li>
        <li>実際の上限は会社の 36 協定で決めた時間です（上の時間より短いこともあります）。協定の内容は会社に確かめられます。</li>
      </ul>
      <p class="src">
        出典: <Src s={SOURCES.jougen} />
      </p>
    </Card>
  );
}
