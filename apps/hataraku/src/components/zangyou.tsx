import { useMemo } from 'preact/hooks';
import { COMBOS, EXCLUDED_ALLOWANCES, SOURCES } from '../core/config.ts';
import { calcPay, DEFAULT_RATES, unitPrice, type Hours, type Rates } from '../core/pay.ts';
import type { Wage } from '../core/store.ts';
import { monthOfData, payHours } from '../core/summary.ts';
import { fmtHM } from '../core/time.ts';
import { OT60 } from '../core/work.ts';
import { useApp, useForm } from './ctx.ts';
import { ymLabel } from './kinmu.tsx';
import { Big, Card, Check, Disclaim, fmt, Note, Num, Seg, Src, yen } from './ui.tsx';

export const yen2 = (n: number) => `${n.toLocaleString('ja-JP', { maximumFractionDigits: 2, minimumFractionDigits: 0 })}円`;

export function Zangyou() {
  return (
    <>
      <Tanka />
      <Calc />
      <RateTable />
      <Disclaim />
    </>
  );
}

function Tanka() {
  const { data, update } = useApp();
  const w = data.wage;
  const setW = (p: Partial<Wage>) => update((d) => ({ ...d, wage: { ...d.wage, ...p } }));
  const [f, setF] = useForm('tanka', { leap: false });
  const u = unitPrice({ ...w, leap: f.leap });
  const days = (f.leap ? 366 : 365) - w.annualHolidays;
  return (
    <Card title="1 時間あたりの単価" id="tanka" lead="残業代は「1 時間あたりの賃金 × 時間 × 割増率」で計算します。月給の人は、月給を月平均所定労働時間で割って単価を出します。">
      <Seg
        label="給与の形"
        value={w.type}
        testid="w-type"
        options={[
          { value: 'monthly', label: '月給' },
          { value: 'hourly', label: '時給' },
          { value: 'daily', label: '日給' },
        ]}
        onChange={(v) => setW({ type: v })}
      />
      {w.type === 'monthly' && (
        <>
          <div class="grid2">
            <Num label="月給（基本給＋手当）" value={w.salary} unit="円" onChange={(v) => setW({ salary: v })} testid="w-salary" hint="残業代・賞与は入れない" />
            <Num label="単価から除く手当の合計" value={w.excluded} unit="円" onChange={(v) => setW({ excluded: v })} testid="w-excluded" hint="家族・通勤・住宅手当など（下の一覧）" />
            <Num label="年間休日" value={w.annualHolidays} unit="日" max={365} onChange={(v) => setW({ annualHolidays: v, avgHours: 0 })} testid="w-holidays" />
            <Num label="1 日の所定労働時間" value={w.dailyHours} digits={2} unit="時間" max={24} onChange={(v) => setW({ dailyHours: v, avgHours: 0 })} testid="w-daily-hours" />
          </div>
          <Check label="うるう年（1 年を 366 日で数える）" checked={f.leap} onChange={(v) => setF({ leap: v })} />
          <Num label="月平均所定労働時間を直接入れる（任意）" value={w.avgHours} digits={2} unit="時間" max={744} onChange={(v) => setW({ avgHours: v })} testid="w-avg" hint="給与明細や賃金規程に書いてあれば、その数を入れると優先します" class="narrow" />
          <details class="mini">
            <summary>単価から除く手当（7 つ）</summary>
            <ul>
              {EXCLUDED_ALLOWANCES.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <p class="hint">労働基準法 37 条 5 項・施行規則 21 条。名前ではなく中身で判断され、たとえば全員に同じ額の「住宅手当」は除けないとされています。</p>
          </details>
        </>
      )}
      {w.type === 'hourly' && <Num label="時給" value={w.hourly} digits={2} unit="円" onChange={(v) => setW({ hourly: v })} testid="w-hourly" class="narrow" />}
      {w.type === 'daily' && (
        <div class="grid2">
          <Num label="日給" value={w.daily} unit="円" onChange={(v) => setW({ daily: v })} testid="w-daily" />
          <Num label="1 日の所定労働時間" value={w.dailyHours} digits={2} unit="時間" max={24} onChange={(v) => setW({ dailyHours: v })} />
        </div>
      )}
      {u.error ? (
        <Note tone="warn">{u.error}</Note>
      ) : (
        <div class="result" aria-live="polite">
          <Big label="1 時間あたりの単価" value={yen2(Math.round(u.unit * 100) / 100)} testid="unit" />
          {w.type === 'monthly' && (
            <p class="formula" data-testid="unit-formula">
              {w.avgHours > 0 ? '' : `月平均所定労働時間 =（${f.leap ? 366 : 365} − ${w.annualHolidays}）日 × ${fmt(w.dailyHours, 2)} 時間 ÷ 12 = ${fmt(u.avgHours, 2)} 時間（${days} 日）。`}
              単価 =（{yen(w.salary)} − {yen(w.excluded)}）÷ {fmt(u.avgHours, 2)} 時間 = {yen2(Math.round(u.unit * 100) / 100)}
            </p>
          )}
          {w.type === 'daily' && <p class="formula">単価 = {yen(w.daily)} ÷ {fmt(w.dailyHours, 2)} 時間</p>}
        </div>
      )}
    </Card>
  );
}

function Calc() {
  const { data, update, go, preset } = useApp();
  const u = unitPrice({ ...data.wage, leap: !!data.forms.tanka?.leap });
  const [f, setF] = useForm('zangyou', { src: preset ? 'manual' : 'timecard', inOT: 0, ot: preset === '60' ? 70 : preset === 'night' || preset === 'hol' ? 0 : 20, night: preset === 'night' ? 10 : 0, hol: preset === 'hol' ? 8 : 0 });
  const m = useMemo(() => monthOfData(data), [data.days, data.month, data.rules, data.rounding]);
  const fromTc = f.src === 'timecard';
  const hasTc = m.days > 0;
  const h: Hours = fromTc
    ? payHours(m, data.rounding)
    : { reg: 0, inOT: f.inOT * 60, ot: Math.min(f.ot * 60, OT60), ot60: Math.max(0, f.ot * 60 - OT60), hol: f.hol * 60, night: f.night * 60 };
  const r = data.rates;
  const setRate = (p: Partial<Rates>) => update((d) => ({ ...d, rates: { ...d.rates, ...p } }));
  const res = calcPay(u.unit, h, r, data.wage.type === 'hourly' && fromTc);
  const changed = (Object.keys(DEFAULT_RATES) as (keyof Rates)[]).some((k) => r[k] !== DEFAULT_RATES[k]);
  return (
    <Card title="残業代の計算" id="zangyou-calc" lead="タイムカードの集計か、時間を直接入れて、時間外・深夜・休日の割増を足した金額を出します。">
      <Seg
        label="時間の入れ方"
        value={f.src as 'timecard' | 'manual'}
        testid="z-src"
        options={[
          { value: 'timecard', label: `タイムカード（${ymLabel(data.month)}）` },
          { value: 'manual', label: '時間を直接入れる' },
        ]}
        onChange={(v) => setF({ src: v })}
      />
      {fromTc && !hasTc && (
        <Note tone="info">
          {ymLabel(data.month)}のタイムカードがまだ空です。{' '}
          <button type="button" class="linklike" onClick={() => go('kinmu', 'timecard')}>
            タイムカードに入れる
          </button>
          か、「時間を直接入れる」を選んでください。
        </Note>
      )}
      {!fromTc && (
        <>
          <div class="grid2">
            <Num label="時間外（法定外残業）の合計" value={f.ot} digits={2} unit="時間" max={744} onChange={(v) => setF({ ot: v })} testid="z-ot" hint="1 日 8 時間・週 40 時間を超えた時間。60 時間を超えた分は自動で 50% に" />
            <Num label="深夜（22〜5 時）に働いた時間" value={f.night} digits={2} unit="時間" max={744} onChange={(v) => setF({ night: v })} testid="z-night" hint="時間外・休日と重なる時間も含めた合計" />
            <Num label="法定休日に働いた時間" value={f.hol} digits={2} unit="時間" max={744} onChange={(v) => setF({ hol: v })} testid="z-hol" />
            <Num label="法定内残業（所定を超え 8 時間以内）" value={f.inOT} digits={2} unit="時間" max={744} onChange={(v) => setF({ inOT: v })} testid="z-inot" hint="例: 所定 7 時間の人が 8 時間働いた 1 時間" />
          </div>
        </>
      )}
      {u.error ? (
        <Note tone="warn">
          単価が出せません（{u.error}）。上の「1 時間あたりの単価」を入れてください。
        </Note>
      ) : (
        <div class="result" aria-live="polite">
          <div class="bigs">
            <Big label={data.wage.type === 'hourly' && fromTc ? '所定内＋残業代の合計' : '残業代などの合計（割増を含む）'} value={yen(res.total)} testid="z-total" sub={`単価 ${yen2(Math.round(u.unit * 100) / 100)}`} />
            <Big label="時間外の合計" value={fmtHM(h.ot + h.ot60)} tone={h.ot60 ? 'warn' : 'plain'} sub={h.ot60 ? `うち 60 時間超 ${fmtHM(h.ot60)}` : undefined} testid="z-othours" />
          </div>
          <div class="table-wrap" tabIndex={0} role="region" aria-label="残業代の内訳">
            <table class="lines pay" data-testid="z-lines">
              <caption class="sr-only">残業代の内訳</caption>
              <thead>
                <tr>
                  <th scope="col">項目</th>
                  <th scope="col">時間</th>
                  <th scope="col">倍率</th>
                  <th scope="col">金額</th>
                </tr>
              </thead>
              <tbody>
                {res.lines.map((l) => (
                  <tr key={l.id} data-line={l.id} class={l.minutes ? '' : 'zero'}>
                    <th scope="row">{l.label}</th>
                    <td>{fmtHM(l.minutes)}</td>
                    <td>{l.mult.toFixed(2)}</td>
                    <td>{yen(l.amount)}</td>
                  </tr>
                ))}
                <tr class="strong">
                  <th scope="row" colSpan={3}>
                    合計
                  </th>
                  <td>{yen(res.total)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="hint">
            深夜は「割増分 {r.night}%」だけを別の行で足します（時間外の深夜は 1.{String(r.ot).padStart(2, '0')} ＋ 0.{String(r.night).padStart(2, '0')} 倍）。1 円未満は項目ごとに四捨五入。
            {fromTc && data.rounding.mode === 'month30' && ' 月の合計の 30 分単位の丸めをしています。'}
            {data.wage.type !== 'hourly' && ' 月給・日給の人の所定内の賃金は給与に含まれるので、ここには入れていません。'}
          </p>
          {changed && <Note tone="info">割増率を法律の最低から変えています。</Note>}
        </div>
      )}
      <details class="mini" id="rates">
        <summary>割増率を変える（会社の規程が法律より高いとき）</summary>
        <div class="grid3">
          <Num label="時間外" value={r.ot} digits={1} unit="%" max={300} onChange={(v) => setRate({ ot: v })} testid="rate-ot" />
          <Num label="月 60 時間超" value={r.ot60} digits={1} unit="%" max={300} onChange={(v) => setRate({ ot60: v })} />
          <Num label="深夜" value={r.night} digits={1} unit="%" max={300} onChange={(v) => setRate({ night: v })} />
          <Num label="法定休日" value={r.hol} digits={1} unit="%" max={300} onChange={(v) => setRate({ hol: v })} />
          <Num label="法定内残業の支払い" value={r.inOT} digits={1} unit="%" max={300} onChange={(v) => setRate({ inOT: v })} hint="100% = 割増なし（1.00 倍）" />
        </div>
        <button type="button" class="btn small" onClick={() => update((d) => ({ ...d, rates: { ...DEFAULT_RATES } }))}>
          法律の最低に戻す
        </button>
      </details>
    </Card>
  );
}

function RateTable() {
  return (
    <Card title="割増率の一覧" id="warimashi" lead="法律で決まっている最低の割増率です。会社の規程でこれより高く決めていることがあります。">
      <div class="table-wrap" tabIndex={0} role="region" aria-label="割増率の一覧">
        <table class="lines">
          <caption class="sr-only">割増率の一覧</caption>
          <thead>
            <tr>
              <th scope="col">働き方</th>
              <th scope="col">割増率</th>
              <th scope="col">支払いの倍率</th>
            </tr>
          </thead>
          <tbody>
            {COMBOS.map((c) => (
              <tr key={c.label}>
                <th scope="row">{c.label}</th>
                <td>
                  {c.rate}%（{c.how}）
                </td>
                <td>{c.label.startsWith('深夜だけ') ? `0.${c.rate} 倍を上乗せ` : `${(1 + c.rate / 100).toFixed(2)} 倍`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul class="notes">
        <li>月 60 時間を超える時間外の 50% は、2023 年 4 月から中小企業にも適用されています。</li>
        <li>法定休日に 8 時間を超えて働いても、時間外の割増は重ならず休日の 35%（深夜なら 60%）とされています。</li>
        <li>所定休日（法定休日ではない会社の休み）の労働は、週 40 時間を超えた分が時間外（25%）です。</li>
        <li>管理監督者（いわゆる管理職のうち一定の人）は時間外・休日の割増の対象外ですが、深夜の割増は対象とされています。肩書きだけでは決まりません。</li>
      </ul>
      <p class="src">
        出典: <Src s={SOURCES.warimashi} />・<Src s={SOURCES.roudoujikan} />
      </p>
    </Card>
  );
}
