import { fmtHours, monthDays } from '../lib/calendar.ts';
import { HOLIDAY_SOURCE } from '../lib/holidays.ts';
import { printLayout, type Paper } from '../lib/print.ts';
import { summarizeDays, summarizeMembers } from '../lib/summary.ts';
import type { Sheet } from '../lib/types.ts';
import { WEEK_JA } from '../lib/types.ts';

type Props = { sheet: Sheet; paper: Paper; color: boolean; summary: boolean; note: boolean };

/** 印刷用のシフト表（寸法はすべて mm）。画面では縮小プレビュー、印刷ではこれだけを出す */
export function PrintSheet({ sheet: s, paper, color, summary, note }: Props) {
  const days = monthDays(s.year, s.month);
  const work = s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night');
  const showNote = note && !!s.note.trim();
  const L = printLayout({ paper, days: days.length, members: s.members.length, footRows: work.length, summary, note: showNote });
  const pm = new Map(s.patterns.map((p) => [p.id, p]));
  const ms = summarizeMembers(s);
  const ds = summarizeDays(s);
  const mm = (v: number) => `${Math.round(v * 100) / 100}mm`;
  return (
    <div class={`print-sheet ${color ? 'color' : 'mono'}`} data-paper={paper} style={{ width: mm(L.contentW) }}>
      <div class="ps-title" style={{ fontSize: `${L.titlePt}pt` }}>
        <span>{s.title}</span>
        <span class="ps-month">
          {s.year}年{s.month}月
        </span>
      </div>
      <table class="ps-table" style={{ width: mm(L.contentW) }}>
        <colgroup>
          <col style={{ width: mm(L.nameW) }} />
          {days.map((d) => (
            <col key={d.day} style={{ width: mm(L.dayW) }} />
          ))}
          {Array.from({ length: L.sumCols }, (_, i) => (
            <col key={`s${i}`} style={{ width: mm(L.sumW) }} />
          ))}
        </colgroup>
        <thead style={{ fontSize: `${L.headPt}pt` }}>
          <tr style={{ height: mm(L.headH) }}>
            <th class="ps-name">氏名</th>
            {days.map((d) => (
              <th key={d.day} class={`ps-d dow-${d.dow} ${d.holiday ? 'hol' : ''}`}>
                {d.day}
                <br />
                {d.holiday ? '祝' : WEEK_JA[d.dow]}
              </th>
            ))}
            {summary && (
              <>
                <th>日数</th>
                <th>時間</th>
                <th>夜勤</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {s.members.map((m, mi) => (
            <tr key={m.id} style={{ height: mm(L.rowH) }}>
              <th class="ps-name" style={{ fontSize: `${L.namePt}pt` }}>
                {m.name}
              </th>
              {days.map((d, i) => {
                const p = pm.get(s.cells[m.id]?.[i]);
                return (
                  <td key={d.day} class={`ps-c ${d.weekend ? 'we' : ''}`} style={{ fontSize: `${L.cellPt}pt`, background: color && p ? p.color : undefined }}>
                    {p?.short ?? ''}
                  </td>
                );
              })}
              {summary && (
                <>
                  <td class="ps-s">{ms[mi].workDays}</td>
                  <td class="ps-s">{fmtHours(ms[mi].hours)}</td>
                  <td class="ps-s">{ms[mi].nights}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot style={{ fontSize: `${L.headPt}pt` }}>
          {work.map((p) => (
            <tr key={p.id} style={{ height: mm(L.footRowH) }}>
              <th class="ps-name">{p.name}</th>
              {ds.map((d) => {
                const diff = d.diff[p.id] ?? 0;
                return (
                  <td key={d.day} class={diff < 0 ? 'ps-short' : ''}>
                    {d.count[p.id] ?? 0}
                  </td>
                );
              })}
              {summary && <td colSpan={3} />}
            </tr>
          ))}
        </tfoot>
      </table>
      <div class="ps-legend">
        {s.patterns.map((p) => (
          <span key={p.id} class="ps-lg">
            <span class="ps-sw" style={{ background: color ? p.color : '#fff' }}>
              {p.short}
            </span>
            {p.name}
            {p.start && p.end ? ` ${p.start}〜${p.end}` : ''}
          </span>
        ))}
        <span class="ps-src">祝日: {HOLIDAY_SOURCE}</span>
      </div>
      {showNote && <p class="ps-note">{s.note}</p>}
    </div>
  );
}
