/** 日付の計算（年賀状の年・和暦・正月の行事・投函の目安）。DOM に触れない純粋な関数だけ */
import { toKanjiNumber } from './kanji.ts';
import { postalFor } from '../data/postal.ts';

/** 年賀状の「対象の年」: 7〜12 月は来年、1〜6 月は今年 */
export function targetYear(now: Date): number {
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
}

/** 令和の年（2019 = 1）。2019 年より前は null */
export function reiwa(year: number): number | null {
  return year >= 2019 ? year - 2018 : null;
}

/** 「令和九年」「令和元年」 */
export function reiwaKanji(year: number): string {
  const r = reiwa(year);
  if (r === null) return `${year}年`;
  return `令和${r === 1 ? '元' : toKanjiNumber(r)}年`;
}

/** YYYY-MM-DD（その日の 0 時、端末の時刻帯） */
export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const WD = ['日', '月', '火', '水', '木', '金', '土'];
/** 「12 月 27 日（日）」 */
export function jpDate(s: string | Date, withYear = false): string {
  const d = typeof s === 'string' ? parseYmd(s) : s;
  return `${withYear ? `${d.getFullYear()} 年 ` : ''}${d.getMonth() + 1} 月 ${d.getDate()} 日（${WD[d.getDay()]}）`;
}

/** a から b までの日数（同じ日は 0、b が前なら負） */
export function daysBetween(a: Date, b: Date): number {
  const x = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const y = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((y - x) / 86_400_000);
}

/** n 番目の w 曜日（w: 0=日） */
export function nthWeekday(year: number, month1: number, w: number, n: number): Date {
  const first = new Date(year, month1 - 1, 1);
  const off = (w - first.getDay() + 7) % 7;
  return new Date(year, month1 - 1, 1 + off + (n - 1) * 7);
}

/** 官公庁の仕事始め: 1 月 4 日。土日なら次の月曜 */
export function shigotoHajime(year: number): Date {
  const d = new Date(year, 0, 4);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}

export type ShougatsuItem = { date: string; name: string; note: string; check?: boolean };

/** その年の正月の行事（地域差のあるものは代表的な例と注記） */
export function shougatsu(year: number): ShougatsuItem[] {
  const f = (m: number, d: number) => ymd(new Date(year, m - 1, d));
  return [
    { date: f(1, 1), name: '元日', note: '年の最初の日（国民の祝日）。「元旦」は元日の朝のこと' },
    { date: f(1, 3), name: '三が日の終わり', note: '1 月 1 日〜3 日を三が日といいます' },
    { date: ymd(shigotoHajime(year)), name: '官公庁の仕事始め', note: '12 月 29 日〜1 月 3 日が休み。土日のときは次の平日' },
    { date: f(1, 5), name: '小寒（寒の入り）', note: '寒の入り。寒中見舞いはこのころから出せるともいわれます', check: true },
    { date: f(1, 7), name: '七草・松の内の終わり（関東など）', note: '人日の節句。関東などでは松の内を 1 月 7 日までとすることが多い' },
    { date: f(1, 11), name: '鏡開き（関東など）', note: '松の内が 7 日までの地域では 11 日に鏡開きをすることが多い' },
    { date: ymd(nthWeekday(year, 1, 1, 2)), name: '成人の日', note: '1 月の第 2 月曜日（国民の祝日）' },
    { date: f(1, 15), name: '小正月・松の内の終わり（関西など）', note: '関西などでは松の内を 1 月 15 日までとすることが多い。鏡開きを 15 日や 20 日にする地域も' },
    { date: f(1, 20), name: '大寒', note: '1 年で最も寒いころ', check: true },
    { date: f(2, 3), name: '寒中見舞いの目安の終わり', note: '立春（2 月 4 日ごろ）の前日まで。立春を過ぎたら余寒見舞いに', check: true },
  ];
}

export type PostStatus = { kind: 'unknown' | 'before' | 'open' | 'late' | 'after'; text: string; days: number | null };

/** 今日の時点での投函の案内 */
export function postStatus(now: Date, year = targetYear(now)): PostStatus {
  const p = postalFor(year);
  if (!p.acceptStart || !p.ganjitsuBy) return { kind: 'unknown', text: `${year} 年用の引受期間は要確認です。日本郵便の発表を確認してください。`, days: null };
  const start = parseYmd(p.acceptStart);
  const by = parseYmd(p.ganjitsuBy);
  const newYear = new Date(year, 0, 1);
  if (daysBetween(now, start) > 0)
    return {
      kind: 'before',
      text: `年賀状の受付は ${jpDate(p.acceptStart)} から。元日に届けるには ${jpDate(p.ganjitsuBy)} までに投函しましょう。`,
      days: daysBetween(now, by),
    };
  if (daysBetween(now, by) >= 0) return { kind: 'open', text: `受付中です。元日に届けるには ${jpDate(p.ganjitsuBy)} までに投函しましょう。`, days: daysBetween(now, by) };
  if (daysBetween(now, newYear) > 0) return { kind: 'late', text: '元日に届く目安の日を過ぎました。できるだけ早く投函すれば、三が日や松の内のうちに届けられます。', days: daysBetween(now, by) };
  return { kind: 'after', text: '年が明けました。年賀状は松の内（1 月 7 日、地域によって 15 日）までに届くように。過ぎたら寒中見舞いにします。', days: null };
}
