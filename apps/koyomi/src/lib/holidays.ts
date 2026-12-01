/**
 * 日本の祝日（「国民の祝日に関する法律」1948 年 7 月 20 日施行〜）の計算。
 * - 国民の祝日（固定日・ハッピーマンデー・春分/秋分・特例法による移動・皇室の慶弔の特別な休日）
 * - 振替休日（1973/4/12〜: 日曜の祝日の翌日。2007〜: 日曜の祝日の後の最初の祝日でない日）
 * - 国民の休日（1985/12/27〜: 前日と翌日が国民の祝日である祝日でない日。2006 年までは日曜と振替休日を除く）
 * 春分・秋分の日は前年 2 月の官報で正式に決まる。それより先の年は天文計算による予測値。
 */
import { fromSerial, toSerial, weekday, toISO } from './date.ts';

export type HolidayKind = 'national' | 'substitute' | 'citizens';
export type Holiday = { serial: number; name: string; kind: HolidayKind };

export const HOLIDAY_MIN_YEAR = 1948;
export const HOLIDAY_MAX_YEAR = 2099;
/** 春分・秋分の日が官報で公表済みの最後の年（毎年 2 月に翌年分が公表される） */
export const OFFICIAL_UNTIL = 2027;
/** 出典 */
export const HOLIDAY_SOURCE = { title: '内閣府「国民の祝日」について', url: 'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html' };

/** n 番目の○曜日（wd: 0=日） */
export function nthWeekday(y: number, m: number, n: number, wd: number): number {
  const first = toSerial(y, m, 1);
  const offset = (wd - weekday(first) + 7) % 7;
  return first + offset + (n - 1) * 7;
}

/** 春分の日（日）。1900〜2099 年の近似式（国立天文台の公表値と一致する範囲で使う） */
export function vernalEquinoxDay(y: number): number {
  if (y <= 1979) return Math.floor(20.8357 + 0.242194 * (y - 1980) - Math.trunc((y - 1983) / 4));
  return Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
}

/** 秋分の日（日） */
export function autumnalEquinoxDay(y: number): number {
  if (y <= 1979) return Math.floor(23.2588 + 0.242194 * (y - 1980) - Math.trunc((y - 1983) / 4));
  return Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
}

/** その年の「国民の祝日」（振替休日・国民の休日を除く） */
function nationalHolidays(y: number): Holiday[] {
  const out: Holiday[] = [];
  const add = (m: number, d: number, name: string) => out.push({ serial: toSerial(y, m, d), name, kind: 'national' });
  const addS = (serial: number, name: string) => out.push({ serial, name, kind: 'national' });
  const lawStart = toSerial(1948, 7, 20);

  add(1, 1, '元日');
  if (y >= 2000) addS(nthWeekday(y, 1, 2, 1), '成人の日');
  else add(1, 15, '成人の日');
  if (y >= 1967) add(2, 11, '建国記念の日');
  if (y >= 2020) add(2, 23, '天皇誕生日');
  add(3, vernalEquinoxDay(y), '春分の日');
  if (y >= 2007) add(4, 29, '昭和の日');
  else if (y >= 1989) add(4, 29, 'みどりの日');
  else add(4, 29, '天皇誕生日');
  add(5, 3, '憲法記念日');
  if (y >= 2007) add(5, 4, 'みどりの日');
  add(5, 5, 'こどもの日');
  if (y === 2020) add(7, 23, '海の日');
  else if (y === 2021) add(7, 22, '海の日');
  else if (y >= 2003) addS(nthWeekday(y, 7, 3, 1), '海の日');
  else if (y >= 1996) add(7, 20, '海の日');
  if (y === 2020) add(8, 10, '山の日');
  else if (y === 2021) add(8, 8, '山の日');
  else if (y >= 2016) add(8, 11, '山の日');
  if (y >= 2003) addS(nthWeekday(y, 9, 3, 1), '敬老の日');
  else if (y >= 1966) add(9, 15, '敬老の日');
  add(9, autumnalEquinoxDay(y), '秋分の日');
  if (y === 2020) add(7, 24, 'スポーツの日');
  else if (y === 2021) add(7, 23, 'スポーツの日');
  else if (y >= 2020) addS(nthWeekday(y, 10, 2, 1), 'スポーツの日');
  else if (y >= 2000) addS(nthWeekday(y, 10, 2, 1), '体育の日');
  else if (y >= 1966) add(10, 10, '体育の日');
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');
  if (y >= 1989 && y <= 2018) add(12, 23, '天皇誕生日');

  // 皇室の慶弔による特別な休日（その年限りの法律で国民の祝日とされた日）
  if (y === 1959) add(4, 10, '皇太子明仁親王の結婚の儀');
  if (y === 1989) add(2, 24, '昭和天皇の大喪の礼');
  if (y === 1990) add(11, 12, '即位礼正殿の儀');
  if (y === 1993) add(6, 9, '皇太子徳仁親王の結婚の儀');
  if (y === 2019) add(5, 1, '天皇の即位の日');
  if (y === 2019) add(10, 22, '即位礼正殿の儀');

  return out.filter((h) => h.serial >= lawStart).sort((a, b) => a.serial - b.serial);
}

const cache = new Map<number, Holiday[]>();

/** その年の祝日・休日の一覧（日付順） */
export function holidaysOfYear(y: number): Holiday[] {
  if (y < HOLIDAY_MIN_YEAR || y > HOLIDAY_MAX_YEAR) return [];
  const hit = cache.get(y);
  if (hit) return hit;
  // 年をまたぐ振替（12/31 は祝日でないので実際には起きないが、前後の年も見ておく）
  const national = nationalHolidays(y);
  const set = new Set(national.map((h) => h.serial));
  const out = [...national];

  // 振替休日
  const subStart = toSerial(1973, 4, 12);
  for (const h of national) {
    if (weekday(h.serial) !== 0 || h.serial < subStart) continue;
    let s = h.serial + 1;
    if (y >= 2007) while (set.has(s)) s++;
    else if (set.has(s)) continue;
    if (fromSerial(s).y === y) out.push({ serial: s, name: '振替休日', kind: 'substitute' });
  }
  const subs = new Set(out.filter((h) => h.kind === 'substitute').map((h) => h.serial));

  // 国民の休日（祝日に挟まれた日）
  if (y >= 1985) {
    const citizensStart = toSerial(1985, 12, 27);
    for (const h of national) {
      const s = h.serial + 1;
      if (s < citizensStart || set.has(s) || !set.has(s + 1) || subs.has(s)) continue;
      if (y < 2007 && weekday(s) === 0) continue;
      out.push({ serial: s, name: '国民の休日', kind: 'citizens' });
    }
  }
  out.sort((a, b) => a.serial - b.serial);
  cache.set(y, out);
  return out;
}

/** その日が祝日・休日なら名前を返す */
export function holidayName(serial: number): string | null {
  const y = fromSerial(serial).y;
  return holidaysOfYear(y).find((h) => h.serial === serial)?.name ?? null;
}

export function isHoliday(serial: number): boolean {
  return holidayName(serial) !== null;
}

/** 範囲内の祝日・休日 */
export function holidaysBetween(from: number, to: number): Holiday[] {
  if (to < from) return [];
  const out: Holiday[] = [];
  for (let y = fromSerial(from).y; y <= fromSerial(to).y; y++) for (const h of holidaysOfYear(y)) if (h.serial >= from && h.serial <= to) out.push(h);
  return out;
}

/** 春分・秋分の日が予測値かどうか */
export const isForecastYear = (y: number) => y > OFFICIAL_UNTIL;

/** テスト・デバッグ用: YYYY-MM-DD 名前 の一覧 */
export const holidayList = (y: number) => holidaysOfYear(y).map((h) => [toISO(h.serial), h.name] as const);
