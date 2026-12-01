/**
 * 表データの形と、基本の道具。セルはすべて文字列で持つ（Excel の数値も文字にする）。
 * 列は見出しの名前で指す（レシピを次のファイルにも使えるように）ので、見出しは重ならないようにそろえる。
 */

export type Table = { headers: string[]; rows: string[][] };

export const emptyTable = (): Table => ({ headers: [], rows: [] });

/** 見出しの空欄と重なりを直す（空欄 → 列1、重なり → 名前 (2)） */
export function uniqueHeaders(headers: string[]): string[] {
  const seen = new Set<string>();
  return headers.map((h, i) => {
    const base = String(h ?? '').trim() || `列${i + 1}`;
    let name = base;
    let n = 2;
    while (seen.has(name)) name = `${base} (${n++})`;
    seen.add(name);
    return name;
  });
}

/** 行の長さを見出しの数にそろえる（足りなければ空欄、多ければ見出しを足す） */
export function fromMatrix(matrix: string[][], headerRow: boolean): Table {
  const width = matrix.reduce((m, r) => Math.max(m, r.length), 0);
  const head = headerRow && matrix.length ? matrix[0] : [];
  const body = headerRow ? matrix.slice(1) : matrix;
  const headers = uniqueHeaders(Array.from({ length: width }, (_, i) => (headerRow ? (head[i] ?? '') : '')));
  const rows = body.map((r) => (r.length === width ? r.slice() : Array.from({ length: width }, (_, i) => r[i] ?? '')));
  return { headers, rows };
}

export const toMatrix = (t: Table, withHeader = true): string[][] => (withHeader ? [t.headers, ...t.rows] : t.rows);

/** 列の名前から位置（無ければ -1）。「#3」の形は 3 列目 */
export function colIndex(t: Table, name: string): number {
  const i = t.headers.indexOf(name);
  if (i >= 0) return i;
  const m = /^#(\d+)$/.exec(name);
  if (m) {
    const k = Number(m[1]) - 1;
    return k >= 0 && k < t.headers.length ? k : -1;
  }
  return -1;
}

export const cloneTable = (t: Table): Table => ({ headers: t.headers.slice(), rows: t.rows.map((r) => r.slice()) });

/** 数として読めるか（全角数字・カンマ・円記号・% は受け付ける） */
export function toNumber(s: string): number | null {
  if (s == null) return null;
  let v = String(s)
    .trim()
    .replace(/[０-９．－＋，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/^[¥￥$]/, '')
    .replace(/円$/, '');
  if (!v) return null;
  let neg = false;
  if (/^\(.*\)$/.test(v) || /^△/.test(v) || /^▲/.test(v)) {
    neg = true;
    v = v.replace(/^[(△▲]|\)$/g, '');
  }
  const pct = v.endsWith('%');
  if (pct) v = v.slice(0, -1);
  if (!/^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?([eE][-+]?\d+)?$/.test(v) || !/\d/.test(v)) return null;
  let n = Number(v.replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  if (pct) n /= 100;
  return neg ? -n : n;
}

/** 表示用の数（小数の誤差を丸める） */
export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '';
  const r = Math.round(n * 1e10) / 1e10;
  return String(r);
}

/** 列の名前 A, B, …, Z, AA（Excel の列記号） */
export function colLetter(i: number): string {
  let s = '';
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function letterToIndex(s: string): number {
  let n = 0;
  for (const c of s.toUpperCase()) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}
