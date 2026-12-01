/**
 * 時間外労働の上限（労働基準法 36 条。一般的な説明として）。12 か月の時間外・休日労働の時間から、
 * 原則（月 45・年 360）と特別条項がある場合（年 720・月 100 未満・2〜6 か月平均 80 以内・45 超は年 6 回まで）を確かめる。
 * 建設・自動車運転・医師などの業務は別の決まりがあり、ここでは扱わない。
 */
import { JOUGEN } from './config.ts';

export type MonthHours = { ot: number; hol: number };
export type Check = { id: string; label: string; ok: boolean; detail: string };
export type LimitResult = { yearOT: number; over45: number; maxMonth: number; worstAvg: { avg: number; months: number; end: number } | null; basic: Check[]; special: Check[] };

const r1 = (v: number) => Math.round(v * 10) / 10;

export function checkLimits(months: MonthHours[], henkei = false): LimitResult {
  const m45 = henkei ? JOUGEN.monthHenkei : JOUGEN.month;
  const y360 = henkei ? JOUGEN.yearHenkei : JOUGEN.year;
  const ot = months.map((m) => Math.max(0, m.ot || 0));
  const both = months.map((m) => Math.max(0, m.ot || 0) + Math.max(0, m.hol || 0));
  const yearOT = r1(ot.reduce((s, v) => s + v, 0));
  const over45 = ot.filter((v) => v > m45).length;
  const maxMonth = Math.max(0, ...both);
  const maxOT = Math.max(0, ...ot);
  let worst: LimitResult['worstAvg'] = null;
  for (let end = 0; end < both.length; end++) {
    for (let k = 2; k <= 6 && end - k + 1 >= 0; k++) {
      const win = both.slice(end - k + 1, end + 1);
      if (!win.some((v) => v > 0)) continue;
      const avg = win.reduce((s, v) => s + v, 0) / k;
      if (!worst || avg > worst.avg) worst = { avg: r1(avg), months: k, end };
    }
  }
  const basic: Check[] = [
    { id: 'm45', label: `時間外は毎月 ${m45} 時間以内`, ok: maxOT <= m45, detail: `いちばん多い月 ${r1(maxOT)} 時間` },
    { id: 'y360', label: `時間外は 1 年で ${y360} 時間以内`, ok: yearOT <= y360, detail: `1 年の合計 ${yearOT} 時間` },
  ];
  const special: Check[] = [
    { id: 'y720', label: `時間外は 1 年で ${JOUGEN.specialYear} 時間以内`, ok: yearOT <= JOUGEN.specialYear, detail: `1 年の合計 ${yearOT} 時間` },
    { id: 'm100', label: `時間外＋休日労働は毎月 ${JOUGEN.specialMonth} 時間未満`, ok: maxMonth < JOUGEN.specialMonth, detail: `いちばん多い月 ${r1(maxMonth)} 時間` },
    { id: 'avg80', label: `時間外＋休日労働は 2〜6 か月の平均がどれも ${JOUGEN.specialAvg} 時間以内`, ok: !worst || worst.avg <= JOUGEN.specialAvg, detail: worst ? `いちばん高い平均 ${worst.avg} 時間（${worst.months} か月）` : '入力なし' },
    { id: 't6', label: `時間外が ${m45} 時間を超える月は年 ${JOUGEN.specialTimes} 回まで`, ok: over45 <= JOUGEN.specialTimes, detail: `${over45} 回` },
  ];
  return { yearOT, over45, maxMonth: r1(maxMonth), worstAvg: worst, basic, special };
}
