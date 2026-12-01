/**
 * カレンダー表示と連休の計算。
 */
import { daysInMonth, fromSerial, toSerial, weekday } from './date.ts';
import { closedReason, type BizOptions } from './business.ts';
import { holidayName } from './holidays.ts';

export type Cell = { serial: number; inMonth: boolean; weekday: number; holiday: string | null };

/** 月のカレンダー（日曜始まり、6 週 × 7 日） */
export function monthGrid(y: number, m: number, startMonday = false): Cell[][] {
  const first = toSerial(y, m, 1);
  const lead = (weekday(first) - (startMonday ? 1 : 0) + 7) % 7;
  const start = first - lead;
  const weeks: Cell[][] = [];
  const last = first + daysInMonth(y, m) - 1;
  for (let w = 0; w < 6; w++) {
    const row: Cell[] = [];
    for (let i = 0; i < 7; i++) {
      const s = start + w * 7 + i;
      row.push({ serial: s, inMonth: fromSerial(s).m === m, weekday: weekday(s), holiday: holidayName(s) });
    }
    if (row[0].serial > last) break;
    weeks.push(row);
  }
  return weeks;
}

/** 3 連休以上（休みが 3 日以上続く期間）。年をまたぐ期間は、始まりの年に含める */
export function longWeekends(y: number, biz: BizOptions, min = 3): Array<{ from: number; to: number; days: number }> {
  const out: Array<{ from: number; to: number; days: number }> = [];
  const start = toSerial(y, 1, 1);
  const end = toSerial(y, 12, 31);
  let s = start;
  // 前年から続く連休は除く
  while (s <= end && closedReason(s, biz) !== null && closedReason(s - 1, biz) !== null) s++;
  while (s <= end) {
    if (closedReason(s, biz) === null) {
      s++;
      continue;
    }
    let e = s;
    while (closedReason(e + 1, biz) !== null && e - s < 60) e++;
    if (e - s + 1 >= min) out.push({ from: s, to: e, days: e - s + 1 });
    s = e + 1;
  }
  return out;
}
