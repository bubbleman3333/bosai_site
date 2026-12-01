import { useMemo } from 'preact/hooks';
import { calcPay, unitPrice } from '../core/pay.ts';
import { EMPTY_ENTRY, monthOfData, payHours } from '../core/summary.ts';
import { fmtHM, WEEK_JA } from '../core/time.ts';
import { totalWork } from '../core/work.ts';
import { useApp, useForm } from './ctx.ts';
import { ymLabel } from './kinmu.tsx';
import { yen } from './ui.tsx';
import { yen2 } from './zangyou.tsx';

const KIND = { work: '', off: '所休', legal: '法休' } as const;
const hm = (m: number) => (m ? fmtHM(m) : '');

/**
 * 印刷用の 1 枚（A4 縦・余白 10mm → 幅 190mm）。画面では隠し、印刷のときだけ出す。
 */
export function PrintSheet() {
  const { data, today } = useApp();
  const [f] = useForm('print', { what: 'both', name: '', note: '' });
  const m = useMemo(() => monthOfData(data), [data.days, data.month, data.rules, data.rounding]);
  const u = unitPrice({ ...data.wage, leap: !!data.forms.tanka?.leap });
  const h = payHours(m, data.rounding);
  const pay = calcPay(u.unit, h, data.rates, data.wage.type === 'hourly');
  const t = m.total;
  const showSheet = f.what !== 'pay';
  const showPay = f.what !== 'sheet';
  return (
    <div id="print-root" aria-hidden="true">
      <style id="page-size">{'@page{size:A4 portrait;margin:10mm}'}</style>
      <div class="print-sheet" data-what={f.what}>
        <header class="ps-head">
          <h1>
            {ymLabel(data.month)} {showSheet ? '勤務表' : ''}
            {showSheet && showPay ? '・' : ''}
            {showPay ? '残業代の計算' : ''}
          </h1>
          <p>
            {f.name && <span class="ps-name">氏名: {f.name}　</span>}
            作成日: {today.replace(/-/g, '/')}
          </p>
        </header>
        {showSheet && (
          <table class="ps-table">
            <thead>
              <tr>
                <th>日</th>
                <th>曜</th>
                <th>区分</th>
                <th>出勤</th>
                <th>退勤</th>
                <th>休憩</th>
                <th>実働</th>
                <th>法定内残業</th>
                <th>時間外</th>
                <th>休日</th>
                <th>深夜</th>
                <th>メモ</th>
              </tr>
            </thead>
            <tbody>
              {m.rows.map((r) => {
                const e = data.days[r.date] ?? EMPTY_ENTRY;
                return (
                  <tr key={r.date} class={`k-${r.resolved}`}>
                    <td>{Number(r.date.slice(8))}</td>
                    <td>{WEEK_JA[new Date(r.date + 'T00:00:00Z').getUTCDay()]}</td>
                    <td>{KIND[r.resolved]}</td>
                    <td>{e.start}</td>
                    <td>{e.end}</td>
                    <td>{hm(r.calc.brk)}</td>
                    <td>{hm(r.calc.work)}</td>
                    <td>{hm(r.b.inOT)}</td>
                    <td>{hm(r.b.ot + r.b.ot60)}</td>
                    <td>{hm(r.b.hol)}</td>
                    <td>{hm(r.b.night)}</td>
                    <td class="ps-memo">{e.memo}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={6}>合計（出勤 {m.days} 日）</td>
                <td>{fmtHM(totalWork(t))}</td>
                <td>{fmtHM(t.inOT)}</td>
                <td>{fmtHM(t.ot + t.ot60)}</td>
                <td>{fmtHM(t.hol)}</td>
                <td>{fmtHM(t.night)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
        {showPay && (
          <section class="ps-pay">
            <h2>残業代の計算（この月のタイムカードの時間）</h2>
            {u.error ? (
              <p>単価が入っていません。</p>
            ) : (
              <table class="ps-paytable">
                <tbody>
                  <tr>
                    <th>1 時間あたりの単価</th>
                    <td colSpan={3}>
                      {yen2(Math.round(u.unit * 100) / 100)}
                      {data.wage.type === 'monthly' && `（(${yen(data.wage.salary)} − ${yen(data.wage.excluded)}) ÷ ${u.avgHours.toFixed(2)} 時間）`}
                    </td>
                  </tr>
                  {pay.lines.map((l) => (
                    <tr key={l.id}>
                      <th>{l.label}</th>
                      <td>{fmtHM(l.minutes)}</td>
                      <td>× {l.mult.toFixed(2)}</td>
                      <td>{yen(l.amount)}</td>
                    </tr>
                  ))}
                  <tr class="ps-total">
                    <th colSpan={3}>合計</th>
                    <td>{yen(pay.total)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </section>
        )}
        {f.note && <p class="ps-note">{f.note}</p>}
        <p class="ps-src">
          割増率: 時間外 {data.rates.ot}%・月 60 時間超 {data.rates.ot60}%・深夜 {data.rates.night}%・法定休日 {data.rates.hol}%（法律の最低は厚生労働省の公表内容による）。1 日 8 時間・週 40 時間を超えた分を時間外として計算した目安です。最終的には会社の規程・労働基準監督署・専門家に確認してください。Hataraku（はたらく）で作成。
        </p>
      </div>
    </div>
  );
}
