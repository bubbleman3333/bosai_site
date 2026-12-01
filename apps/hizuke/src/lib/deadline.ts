/**
 * 期限・締め切りの計算。
 * 民法の期間の計算（140〜143 条）に沿う:
 * - 日・週・月・年で定めた期間は、初日を算入しない（翌日から数える）
 * - 週・月・年は暦に従い、起算日の応当日の前日に満了。応当日が無いときはその月の末日に満了
 * - 末日が休日（日曜・祝日など）で、その日に取引をしない慣習があるときは翌日に満了（142 条）
 */
import { addMonths, daysInMonth, endOfMonth, fromSerial, toSerial } from './date.ts';
import { addBusinessDays, rollToBusinessDay, type BizOptions } from './business.ts';

export type DeadlineRule = 'days' | 'weeks' | 'months' | 'years' | 'monthEnd' | 'monthDay' | 'business' | 'before';
export type Adjust = 'none' | 'next' | 'prev';

export type DeadlineInput = {
  start: number;
  rule: DeadlineRule;
  n: number;
  /** 初日を算入する（期間を「その日を含めて」数える） */
  includeFirst: boolean;
  /** monthDay のときの日（31 なら月末） */
  day?: number;
  adjust: Adjust;
};

export const RULE_LABEL: Record<DeadlineRule, string> = {
  days: '○日以内',
  weeks: '○週間以内',
  months: '○か月以内',
  years: '○年以内',
  monthEnd: '○か月後の月末',
  monthDay: '○か月後の○日',
  business: '○営業日以内',
  before: '期日の○日前',
};

/** 暦による期間の末日（起算日 from から n か月） */
export function periodEndMonths(from: number, n: number): number {
  const { y, m, d } = fromSerial(from);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  // 起算日が月の初日なら、満了は前月の末日（応当日の前日）
  if (d > daysInMonth(ny, nm)) return toSerial(ny, nm, daysInMonth(ny, nm));
  return toSerial(ny, nm, d) - 1;
}

export function computeDeadline(i: DeadlineInput, biz: BizOptions): { serial: number; raw: number; adjusted: boolean; note: string } {
  const from = i.includeFirst ? i.start : i.start + 1;
  const n = Math.max(0, Math.floor(i.n));
  let raw: number;
  let note = '';
  switch (i.rule) {
    case 'days':
      raw = from + n - 1;
      note = i.includeFirst ? `${n}日目（初日を含む）` : `翌日から数えて${n}日目（初日不算入）`;
      break;
    case 'weeks':
      raw = from + n * 7 - 1;
      note = '起算日の応当日の前日（民法 143 条）';
      break;
    case 'months':
      raw = periodEndMonths(from, n);
      note = '起算日の応当日の前日。応当日が無い月は月末（民法 143 条）';
      break;
    case 'years':
      raw = periodEndMonths(from, n * 12);
      note = '起算日の応当日の前日。応当日が無い年は月末（民法 143 条）';
      break;
    case 'monthEnd':
      raw = endOfMonth(addMonths(i.start, n).serial);
      note = n === 0 ? '当月末' : n === 1 ? '翌月末' : `${n}か月後の月末`;
      break;
    case 'monthDay': {
      const t = addMonths(i.start, n).serial;
      const { y, m } = fromSerial(t);
      const day = Math.min(Math.max(1, i.day ?? 10), daysInMonth(y, m));
      raw = toSerial(y, m, day);
      note = (i.day ?? 10) > daysInMonth(y, m) ? 'その月に無い日なので月末' : '';
      break;
    }
    case 'business':
      raw = i.includeFirst ? addBusinessDays(rollToBusinessDay(i.start, biz), Math.max(0, n - 1), biz) : addBusinessDays(i.start, n, biz);
      note = i.includeFirst ? '当日（営業日）を 1 日目として数える' : '翌営業日を 1 日目として数える';
      break;
    case 'before':
      raw = i.start - n;
      note = `期日の${n}日前`;
      break;
  }
  let serial = raw;
  if (i.adjust !== 'none') serial = rollToBusinessDay(raw, biz, i.adjust === 'next' ? 1 : -1);
  return { serial, raw, adjusted: serial !== raw, note };
}

/** 今日から期限まで */
export function countdown(today: number, deadline: number) {
  const days = deadline - today;
  return { days, past: days < 0, isToday: days === 0, weeks: Math.floor(Math.abs(days) / 7), restDays: Math.abs(days) % 7 };
}
