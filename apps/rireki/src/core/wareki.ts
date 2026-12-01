/**
 * 和暦（元号）と西暦の変換。履歴書の年月の欄に使う。DOM に触れない純粋な関数だけ。
 * 改元日: 明治 1868/1/25（元年は 1868 年として扱う）、大正 1912/7/30、昭和 1926/12/25、平成 1989/1/8、令和 2019/5/1。
 */

export type Era = { name: string; short: string; start: [number, number, number] };

export const ERAS: Era[] = [
  { name: '令和', short: 'R', start: [2019, 5, 1] },
  { name: '平成', short: 'H', start: [1989, 1, 8] },
  { name: '昭和', short: 'S', start: [1926, 12, 25] },
  { name: '大正', short: 'T', start: [1912, 7, 30] },
  { name: '明治', short: 'M', start: [1868, 1, 25] },
];

const key = (y: number, m: number, d: number) => y * 10000 + m * 100 + d;

/** その日の元号と年（元年は 1）。明治より前は null */
export function toWareki(y: number, m = 1, d = 1): { era: Era; year: number } | null {
  if (!Number.isFinite(y) || y < 1868) return null;
  const k = key(y, m, d);
  for (const e of ERAS) {
    if (k >= key(...e.start)) return { era: e, year: y - e.start[0] + 1 };
  }
  return { era: ERAS[ERAS.length - 1], year: 1 };
}

/** 「令和2年」「令和元年」（gannen=false なら「令和1年」） */
export function warekiYear(y: number, m = 1, d = 1, gannen = true): string {
  const w = toWareki(y, m, d);
  if (!w) return `${y}年`;
  return `${w.era.name}${w.year === 1 && gannen ? '元' : w.year}年`;
}

export type EraMode = 'wareki' | 'seireki';

/** 年の欄に入れる文字（和暦は「令和 2」のように元号と数字。年・月の見出しは表の側にある） */
export function yearCell(y: number, m: number, mode: EraMode): string {
  if (!y) return '';
  if (mode === 'seireki') return String(y);
  const w = toWareki(y, m || 1, 1);
  if (!w) return String(y);
  return `${w.era.name}${w.year === 1 ? '元' : w.year}`;
}

/** 日付の文字（記入日・生年月日）。例: 令和8年12月1日 / 2026年12月1日 */
export function dateText(ymd: string, mode: EraMode): string {
  const p = parseYmd(ymd);
  if (!p) return '';
  const [y, m, d] = p;
  return mode === 'seireki' ? `${y}年${m}月${d}日` : `${warekiYear(y, m, d)}${m}月${d}日`;
}

export function parseYmd(s: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s ?? '');
  if (!m) return null;
  const y = +m[1];
  const mo = +m[2];
  const d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return null;
  return [y, mo, d];
}

export const daysIn = (y: number, m: number) => new Date(y, m, 0).getDate();

const Z2H = (s: string) => s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/**
 * 年の入力を西暦にする。「2020」「令和2」「R2」「r2年」「平成元」「H31」「２０２０」を受け付ける。
 * 2 桁以下の数字だけ（例: 「5」）は元号が分からないので null。
 */
export function parseYear(input: string): number | null {
  const s = Z2H(String(input ?? '')).replace(/\s|年/g, '');
  if (!s) return null;
  if (/^\d{4}$/.test(s)) {
    const y = +s;
    return y >= 1868 && y <= 2200 ? y : null;
  }
  const m = /^(令和|平成|昭和|大正|明治|[RHSTMrhstm])(元|\d{1,2})$/.exec(s);
  if (!m) return null;
  const e = ERAS.find((x) => x.name === m[1] || x.short === m[1].toUpperCase());
  if (!e) return null;
  const n = m[2] === '元' ? 1 : +m[2];
  if (n < 1) return null;
  return e.start[0] + n - 1;
}

/** 満年齢（基準日時点）。誕生日の前日の終わりに 1 つ増える民法の数え方ではなく、一般的な「誕生日に 1 つ増える」数え方 */
export function ageAt(birth: string, at: string): number | null {
  const b = parseYmd(birth);
  const a = parseYmd(at);
  if (!b || !a) return null;
  let age = a[0] - b[0];
  if (a[1] < b[1] || (a[1] === b[1] && a[2] < b[2])) age -= 1;
  return age;
}

/** 西暦と和暦の対応の一覧（早見表用） */
export function eraRows(from: number, to: number): { y: number; w: string }[] {
  const out: { y: number; w: string }[] = [];
  for (let y = from; y <= to; y++) {
    // 年の途中で改元した年は両方を書く
    const a = warekiYear(y, 1, 1);
    const b = warekiYear(y, 12, 31);
    out.push({ y, w: a === b ? a : `${a}・${b}` });
  }
  return out;
}
