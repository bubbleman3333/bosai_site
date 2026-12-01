import { useMemo } from 'preact/hooks';
import { fmtHours, monthDays } from '../lib/calendar.ts';
import { summarizeDays, summarizeMembers, yen } from '../lib/summary.ts';
import type { Sheet } from '../lib/types.ts';
import { WEEK_JA } from '../lib/types.ts';
import { Section } from './ui.tsx';

type Props = { sheet: Sheet; latePremium: boolean; onLatePremium: (v: boolean) => void };

export function Summary({ sheet: s, latePremium, onLatePremium }: Props) {
  const ms = useMemo(() => summarizeMembers(s, latePremium), [s, latePremium]);
  const ds = useMemo(() => summarizeDays(s), [s]);
  const days = useMemo(() => monthDays(s.year, s.month), [s.year, s.month]);
  const work = s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night');
  const shown = s.patterns.filter((p) => p.kind !== 'off' || ms.some((m) => (m.byPattern[p.id] ?? 0) > 0));
  const total = (f: (x: (typeof ms)[number]) => number) => ms.reduce((a, b) => a + f(b), 0);
  let short = 0;
  let over = 0;
  for (const d of ds) for (const v of Object.values(d.diff)) v < 0 ? (short -= v) : (over += v);

  return (
    <>
      <div class="kpis" role="list" aria-label="今月の合計">
        <div class="kpi" role="listitem">
          <span class="kpi-l">延べ勤務日数</span>
          <span class="kpi-v">{total((m) => m.workDays)} 日</span>
        </div>
        <div class="kpi" role="listitem">
          <span class="kpi-l">合計の勤務時間</span>
          <span class="kpi-v">{fmtHours(total((m) => m.hours))} 時間</span>
        </div>
        <div class="kpi" role="listitem">
          <span class="kpi-l">人件費の目安</span>
          <span class="kpi-v">{yen(total((m) => m.cost))}</span>
        </div>
        <div class={`kpi ${short ? 'bad' : 'good'}`} role="listitem">
          <span class="kpi-l">人数の不足</span>
          <span class="kpi-v">{short ? `延べ ${short} 人` : 'なし'}</span>
        </div>
        <div class="kpi" role="listitem">
          <span class="kpi-l">人数の超過</span>
          <span class="kpi-v">{over ? `延べ ${over} 人` : 'なし'}</span>
        </div>
      </div>

      <Section title="人ごとの集計" id="sum-members" desc="人件費は「時給 × 実働時間」に、深夜（22 時〜翌 5 時）の時間の割増の目安（25%）を足したものです。交通費・各種手当・社会保険料などは入っていません。実際の支払いは給与規程に合わせて計算してください。">
        <label class="check">
          <input type="checkbox" checked={latePremium} onChange={(e) => onLatePremium((e.currentTarget as HTMLInputElement).checked)} />
          深夜の割増の目安を入れる
        </label>
        <div class="table-scroll" tabIndex={0} role="region" aria-label="人ごとの集計の表（横にスクロールできます）">
          <table class="sum-table">
            <caption class="sr">メンバーごとの勤務日数・時間・人件費の目安</caption>
            <thead>
              <tr>
                <th scope="col">氏名</th>
                <th scope="col">勤務日数</th>
                <th scope="col">休み</th>
                <th scope="col">勤務時間</th>
                <th scope="col">夜勤</th>
                <th scope="col">土日祝</th>
                <th scope="col">最大連勤</th>
                {shown.map((p) => (
                  <th scope="col" key={p.id} class="pcol">
                    {p.name}
                  </th>
                ))}
                <th scope="col">時給</th>
                <th scope="col">人件費の目安</th>
              </tr>
            </thead>
            <tbody>
              {ms.map((m, i) => {
                const mem = s.members[i];
                const warnDays = (mem.maxDays > 0 && m.workDays > mem.maxDays) || (mem.minDays > 0 && m.workDays < mem.minDays);
                const warnHours = (mem.maxHours > 0 && m.hours > mem.maxHours) || (mem.minHours > 0 && m.hours < mem.minHours);
                return (
                  <tr key={m.memberId}>
                    <th scope="row">{m.name}</th>
                    <td class={warnDays ? 'warn' : ''}>
                      {m.workDays}
                      {(mem.minDays > 0 || mem.maxDays > 0) && (
                        <span class="range">
                          （{mem.minDays || 0}〜{mem.maxDays || '—'}）
                        </span>
                      )}
                    </td>
                    <td>{m.offDays}</td>
                    <td class={warnHours ? 'warn' : ''}>{fmtHours(m.hours)}</td>
                    <td>{m.nights}</td>
                    <td>{m.weekendDays}</td>
                    <td class={s.rules.maxConsecutive && m.maxRun > s.rules.maxConsecutive ? 'warn' : ''}>{m.maxRun}</td>
                    {shown.map((p) => (
                      <td key={p.id}>{m.byPattern[p.id] ?? 0}</td>
                    ))}
                    <td>{mem.wage ? `${mem.wage.toLocaleString('ja-JP')} 円` : '—'}</td>
                    <td>{mem.wage ? yen(m.cost) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">合計</th>
                <td>{total((m) => m.workDays)}</td>
                <td>{total((m) => m.offDays)}</td>
                <td>{fmtHours(total((m) => m.hours))}</td>
                <td>{total((m) => m.nights)}</td>
                <td>{total((m) => m.weekendDays)}</td>
                <td />
                {shown.map((p) => (
                  <td key={p.id}>{total((m) => m.byPattern[p.id] ?? 0)}</td>
                ))}
                <td />
                <td>{yen(total((m) => m.cost))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Section>

      <Section title="日ごとの人数の過不足" id="sum-days" desc="入っている人数 ／ 必要人数。赤は不足、青は超過、緑は過不足なし。">
        <div class="legend-row" aria-hidden="true">
          <span class="lg short">不足</span>
          <span class="lg ok">ちょうど</span>
          <span class="lg over">超過</span>
        </div>
        <div class="table-scroll" tabIndex={0} role="region" aria-label="日ごとの過不足の表（横にスクロールできます）">
          <table class="day-table">
            <caption class="sr">日ごと・勤務パターンごとの人数と必要人数</caption>
            <thead>
              <tr>
                <th scope="col">勤務</th>
                {days.map((d) => (
                  <th scope="col" key={d.day} class={`dow-${d.dow} ${d.holiday ? 'hol' : ''}`}>
                    {d.day}
                    <br />
                    <span class="dw">{d.holiday ? '祝' : WEEK_JA[d.dow]}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {work.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.name}</th>
                  {ds.map((d) => {
                    const diff = d.diff[p.id] ?? 0;
                    const need = d.need[p.id] ?? 0;
                    return (
                      <td key={d.day} class={`need ${diff < 0 ? 'short' : diff > 0 ? 'over' : need ? 'ok' : ''}`}>
                        {d.count[p.id] ?? 0}/{need}
                        {diff !== 0 && <span class="sr">{diff < 0 ? `（${-diff} 人不足）` : `（${diff} 人超過）`}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <th scope="row">合計人数</th>
                {ds.map((d) => (
                  <td key={d.day}>{d.total}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">合計時間</th>
                {ds.map((d) => (
                  <td key={d.day}>{fmtHours(d.hours)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
