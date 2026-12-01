// 旧暦の月の表と二十四節気の表（src/data/kyureki.ts）を src/lib/astro.ts の計算から作る。
// 使い方: node --experimental-strip-types scripts/gen-kyureki.ts > src/data/kyureki.ts
import { lunarMonths, sekkiOfYear } from '../src/lib/astro.ts';
import { toSerial, toISO } from '../src/lib/date.ts';

const FROM = toSerial(2025, 11, 1);
const TO = toSerial(2029, 6, 30);
const months = lunarMonths(FROM, TO).map((m) => `${toISO(m.start)}:${m.leap ? 'L' : ''}${m.month}`);
const sekki: string[] = [];
for (let y = 2025; y <= 2029; y++) for (const s of sekkiOfYear(y)) sekki.push(`${toISO(s.serial)}:${s.name}`);
console.log(`/**
 * 旧暦の月の始まり（朔日）と二十四節気の日付の表（日本時間）。scripts/gen-kyureki.ts で src/lib/astro.ts から生成し、
 * tests/astro.test.ts で「計算と一致」「国立天文台の暦要項・既知の旧正月・中秋の名月と一致」を確かめている。編集しない。
 * 形式: 'YYYY-MM-DD:月'（L は閏月）／'YYYY-MM-DD:節気'
 */
export const KYUREKI_RANGE = { from: '2025-11-01', to: '2029-06-30' } as const;

export const LUNAR_MONTHS: readonly string[] = ${JSON.stringify(months, null, 2).replace(/"/g, "'")};

export const SEKKI_DAYS: readonly string[] = ${JSON.stringify(sekki, null, 2).replace(/"/g, "'")};`);
