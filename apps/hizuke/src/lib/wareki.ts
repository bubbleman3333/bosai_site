/**
 * 和暦（元号）と西暦の変換。明治〜令和。
 * - 改元日: 明治は 1868/1/25（慶応 4 年 1 月 1 日を新暦にしたもの。明治元年は年初にさかのぼって適用）、
 *   大正 1912/7/30、昭和 1926/12/25、平成 1989/1/8、令和 2019/5/1
 * - 明治 5 年（1872 年）までの日本は旧暦（太陰太陽暦）。このツールの日付はすべて新暦（グレゴリオ暦）で計算する
 */
import { fromSerial, toSerial, isValid } from './date.ts';

export type Era = { name: string; short: string; alpha: string; start: number; startISO: string; offset: number; lastYear?: number };

export const ERAS: Era[] = [
  { name: '明治', short: '明', alpha: 'M', startISO: '1868-01-25', start: toSerial(1868, 1, 25), offset: 1867, lastYear: 45 },
  { name: '大正', short: '大', alpha: 'T', startISO: '1912-07-30', start: toSerial(1912, 7, 30), offset: 1911, lastYear: 15 },
  { name: '昭和', short: '昭', alpha: 'S', startISO: '1926-12-25', start: toSerial(1926, 12, 25), offset: 1925, lastYear: 64 },
  { name: '平成', short: '平', alpha: 'H', startISO: '1989-01-08', start: toSerial(1989, 1, 8), offset: 1988, lastYear: 31 },
  { name: '令和', short: '令', alpha: 'R', startISO: '2019-05-01', start: toSerial(2019, 5, 1), offset: 2018 },
];

export const findEra = (name: string) => ERAS.find((e) => e.name === name || e.short === name || e.alpha === name.toUpperCase());

export const eraYearLabel = (n: number) => (n === 1 ? '元' : String(n));

/** 日付 → 和暦。明治より前は null */
export function toWareki(serial: number): { era: Era; year: number; m: number; d: number; text: string; short: string } | null {
  let era: Era | undefined;
  for (const e of ERAS) if (serial >= e.start) era = e;
  const { y, m, d } = fromSerial(serial);
  if (!era) {
    // 1868 年 1 月 1〜24 日も、明治元年（年初にさかのぼって適用）とする
    if (y === 1868) era = ERAS[0];
    else return null;
  }
  const year = y - era.offset;
  return { era, year, m, d, text: `${era.name}${eraYearLabel(year)}年${m}月${d}日`, short: `${era.alpha}${year}.${m}.${d}` };
}

/** 西暦年 → その年に含まれる和暦年（改元の年は 2 つ） */
export function yearToWareki(y: number): Array<{ era: Era; year: number; label: string; from?: string; to?: string }> {
  const out: Array<{ era: Era; year: number; label: string; from?: string; to?: string }> = [];
  ERAS.forEach((e, i) => {
    const next = ERAS[i + 1];
    const startY = fromSerial(e.start).y;
    const endY = next ? fromSerial(next.start).y : Infinity;
    if (y < startY || y > endY) return;
    if (next && y === endY && fromSerial(next.start).m === 1 && fromSerial(next.start).d === 1) return;
    const year = y - e.offset;
    const item: { era: Era; year: number; label: string; from?: string; to?: string } = { era: e, year, label: `${e.name}${eraYearLabel(year)}年` };
    if (y === startY && i > 0) item.from = `${fromSerial(e.start).m}月${fromSerial(e.start).d}日から`;
    if (next && y === endY) {
      const last = fromSerial(next.start - 1);
      item.to = `${last.m}月${last.d}日まで`;
    }
    out.push(item);
  });
  return out;
}

/** 西暦年の和暦表記（例: 2019 → 「平成31年／令和元年」） */
export const yearWarekiLabel = (y: number) => yearToWareki(y).map((x) => x.label).join('／') || '—';

export type WarekiResult =
  | { ok: true; y: number; serial?: number; warning?: string }
  | { ok: false; error: string };

/**
 * 和暦 → 西暦。月日が無ければ年だけ変換する。
 * 元号の範囲外（平成32年・昭和65年など）は、西暦に直したうえで警告を付ける。
 */
export function fromWareki(eraName: string, year: number, m?: number, d?: number): WarekiResult {
  const era = findEra(eraName);
  if (!era) return { ok: false, error: '元号は明治・大正・昭和・平成・令和から選んでください' };
  if (!Number.isInteger(year) || year < 1 || year > 200) return { ok: false, error: '年は 1 以上の整数で入力してください' };
  const y = era.offset + year;
  const idx = ERAS.indexOf(era);
  const next = ERAS[idx + 1];
  let warning: string | undefined;
  if (era.lastYear && year > era.lastYear && next) {
    const right = toWareki(toSerial(y, 12, 31));
    warning = `${era.name}${year}年は存在しません（${era.name}は${era.lastYear}年まで）。西暦${y}年は${right ? right.era.name + eraYearLabel(right.year) + '年' : ''}です`;
  }
  if (m === undefined || d === undefined) return { ok: true, y, warning };
  if (!isValid(y, m, d)) return { ok: false, error: `${y}年${m}月${d}日という日付はありません` };
  const serial = toSerial(y, m, d);
  if (!warning) {
    if (serial < era.start && !(idx === 0 && y === 1868)) {
      const real = toWareki(serial);
      warning = `${era.name}は${fromSerial(era.start).m}月${fromSerial(era.start).d}日からです。この日は${real?.text ?? ''}です`;
    } else if (next && serial >= next.start) {
      const real = toWareki(serial);
      warning = `${era.name}は${fromSerial(next.start - 1).m}月${fromSerial(next.start - 1).d}日までです。この日は${real?.text ?? ''}です`;
    }
  }
  return { ok: true, y, serial, warning };
}

/**
 * 和暦・西暦の文字列を読み取る。
 * 例: 「令和6年4月1日」「R6.4.1」「H31/4/30」「平成元年」「昭和64」「s64.1.7」「2024/4/1」「20240401」
 */
export function parseWarekiText(text: string): { era?: string; year: number; m?: number; d?: number; western?: boolean } | null {
  const t = text
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/元年/g, '1年')
    .replace(/元(?=[./\-年])/g, '1');
  let r = /^(明治|大正|昭和|平成|令和|明|大|昭|平|令|[MTSHRmtshr])(\d{1,3})(?:年|[./\-])?(?:(\d{1,2})(?:月|[./\-])?(?:(\d{1,2})日?)?)?$/.exec(t);
  if (r) {
    const era = findEra(r[1]);
    if (!era) return null;
    return { era: era.name, year: Number(r[2]), m: r[3] ? Number(r[3]) : undefined, d: r[4] ? Number(r[4]) : undefined };
  }
  r = /^(\d{4})(?:年|[./\-])?(?:(\d{1,2})(?:月|[./\-])?(?:(\d{1,2})日?)?)?$/.exec(t);
  if (r) return { year: Number(r[1]), m: r[2] ? Number(r[2]) : undefined, d: r[3] ? Number(r[3]) : undefined, western: true };
  r = /^(\d{4})(\d{2})(\d{2})$/.exec(t);
  if (r) return { year: Number(r[1]), m: Number(r[2]), d: Number(r[3]), western: true };
  return null;
}

