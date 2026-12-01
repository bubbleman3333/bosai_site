/**
 * 暦の注記: 旧暦・六曜・二十四節気・和暦・週番号。
 * 旧暦と節気は検証済みの表（src/data/kyureki.ts、2025 年 11 月〜2029 年 6 月）から引く。範囲外は null。
 */
import { LUNAR_MONTHS, SEKKI_DAYS } from '../data/kyureki.ts';
import { fromISO, fromSerial, toSerial, weekday } from './date.ts';

type LM = { start: number; month: number; leap: boolean };
const MONTHS: LM[] = LUNAR_MONTHS.map((s) => {
  const [iso, m] = s.split(':');
  return { start: fromISO(iso)!, month: Number(m.replace('L', '')), leap: m.startsWith('L') };
});
const SEKKI = new Map<number, string>(SEKKI_DAYS.map((s) => [fromISO(s.slice(0, 10))!, s.slice(11)]));
/** 表の最後の月の終わり（次の朔の前日）は分からないので、最後の月の 29 日目までとする */
const LAST = MONTHS[MONTHS.length - 1].start + 28;

export type Kyureki = { month: number; day: number; leap: boolean };

/** 旧暦の月日（表の範囲外は null） */
export function kyureki(serial: number): Kyureki | null {
  if (serial < MONTHS[0].start || serial > LAST) return null;
  let lo = 0;
  let hi = MONTHS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (MONTHS[mid].start <= serial) lo = mid;
    else hi = mid - 1;
  }
  const m = MONTHS[lo];
  return { month: m.month, day: serial - m.start + 1, leap: m.leap };
}

export const ROKUYOU = ['大安', '赤口', '先勝', '友引', '先負', '仏滅'] as const;
export type Rokuyou = (typeof ROKUYOU)[number];

/** 六曜（旧暦の月＋日を 6 で割った余り。閏月は同じ番号の月として数える） */
export function rokuyou(serial: number): Rokuyou | null {
  const k = kyureki(serial);
  return k ? ROKUYOU[(k.month + k.day) % 6] : null;
}

/** 二十四節気の日なら名前 */
export const sekki = (serial: number): string | null => SEKKI.get(serial) ?? null;

export function kyurekiLabel(k: Kyureki): string {
  return `${k.leap ? '閏' : ''}${k.month}/${k.day}`;
}

/** 西暦年 → 「令和9年」（2019 年は「平成31年／令和元年」） */
export function warekiYear(y: number): string {
  if (y >= 2020) return `令和${y - 2018}年`;
  if (y === 2019) return '平成31年／令和元年';
  if (y >= 1990) return `平成${y - 1988}年`;
  if (y === 1989) return '昭和64年／平成元年';
  return `昭和${y - 1925}年`;
}

/** その日の和暦（令和の範囲） */
export function warekiDate(serial: number): string {
  const { y, m, d } = fromSerial(serial);
  if (serial >= toSerial(2019, 5, 1)) return `令和${y - 2018 === 1 ? '元' : y - 2018}年${m}月${d}日`;
  return `平成${y - 1988}年${m}月${d}日`;
}

/**
 * 週番号。iso: ISO 8601（月曜始まり・その年の最初の木曜を含む週が第 1 週）。
 * simple: 1 月 1 日を含む週を第 1 週とする（週の始まりは weekStart）。
 */
export function weekNumber(serial: number, mode: 'iso' | 'simple', weekStart: 0 | 1 = 1): number {
  if (mode === 'iso') {
    const wd = (weekday(serial) + 6) % 7; // 月=0
    const thursday = serial - wd + 3;
    const y = fromSerial(thursday).y;
    return Math.floor((thursday - toSerial(y, 1, 1)) / 7) + 1;
  }
  const y = fromSerial(serial).y;
  const jan1 = toSerial(y, 1, 1);
  const off = (weekday(jan1) - weekStart + 7) % 7;
  return Math.floor((serial - jan1 + off) / 7) + 1;
}
