/** CSV 出力（Excel で文字化けしないよう BOM、数式として解釈されないよう無害化） */
import { candidateLabel, MARK_LABEL, STATUS_LABEL } from './text.ts';
import { attendanceOf, candidateStats } from './tally.ts';
import type { EventRecord } from './types.ts';

export function cell(v: string | number): string {
  const s = String(v);
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const row = (cols: Array<string | number>) => cols.map(cell).join(',');

export function recordCsv(rec: EventRecord): string {
  const d = rec.def;
  const head = ['名前'];
  if (d.kind === 'schedule') head.push(...d.candidates.map((c) => candidateLabel(c)));
  const showStatus = d.kind === 'attendance' || rec.decided !== null;
  if (showStatus) head.push('出欠');
  if (d.options.plus) head.push('同伴');
  if (d.options.diet) head.push('食事の希望・アレルギー');
  head.push('コメント');
  if (d.options.fee) head.push('会費');
  head.push('回答日時');
  const lines = [row(head)];
  for (const a of rec.answers) {
    const cols: Array<string | number> = [a.name];
    if (d.kind === 'schedule') cols.push(...d.candidates.map((_, i) => ((a.marks[i] ?? -1) < 0 ? '' : MARK_LABEL[a.marks[i]])));
    if (showStatus) {
      const st = attendanceOf(a, rec);
      cols.push(st ? STATUS_LABEL[st] : '');
    }
    if (d.options.plus) cols.push(a.plus);
    if (d.options.diet) cols.push(a.diet);
    cols.push(a.comment);
    if (d.options.fee) cols.push(rec.paid[a.rid] ? '済' : '未');
    cols.push(new Date(a.t * 1000).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' }));
    lines.push(row(cols));
  }
  if (d.kind === 'schedule') {
    const stats = candidateStats(d, rec.answers);
    lines.push(row(['○の数', ...stats.map((s) => s.yes)]));
    lines.push(row(['△の数', ...stats.map((s) => s.maybe)]));
    lines.push(row(['×の数', ...stats.map((s) => s.no)]));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}
