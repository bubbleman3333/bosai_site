/**
 * 表の操作。1 つの操作は JSON にできる「手順（Step）」で、順に当てていくと結果の表になる。
 * 列は見出しの名前で指すので、同じ形の別のファイルにも同じ手順（レシピ）を使える。
 */
import { splitAddress, splitName } from './split.ts';
import { normalizeCell, type NormalizeAction } from './text.ts';
import { colIndex, toNumber, uniqueHeaders, type Table } from './table.ts';

export type FilterCond = 'contains' | 'notContains' | 'equals' | 'notEquals' | 'startsWith' | 'endsWith' | 'empty' | 'notEmpty' | 'gt' | 'gte' | 'lt' | 'lte' | 'regex';
export type SortKey = { col: string; desc?: boolean; as?: 'auto' | 'number' | 'text' };
export type SplitMode = 'delim' | 'address' | 'name' | 'regex';

export type Step =
  | { op: 'deleteCols'; cols: string[] }
  | { op: 'reorderCols'; order: string[] }
  | { op: 'renameCol'; from: string; to: string }
  | { op: 'sort'; keys: SortKey[] }
  | { op: 'filter'; col: string; cond: FilterCond; value?: string; ignoreCase?: boolean }
  | { op: 'dedupe'; cols: string[]; keep?: 'first' | 'last'; loose?: boolean }
  | { op: 'removeEmptyRows' }
  | { op: 'removeEmptyCols' }
  | { op: 'normalize'; cols: string[]; actions: NormalizeAction[] }
  | { op: 'replace'; cols: string[]; find: string; replace: string; regex?: boolean; ignoreCase?: boolean; whole?: boolean }
  | { op: 'split'; col: string; mode: SplitMode; delim?: string; pattern?: string; keep?: boolean; flag?: boolean }
  | { op: 'merge'; cols: string[]; sep: string; name: string; keep?: boolean }
  | { op: 'addCol'; name: string; template: string }
  | { op: 'fillDown'; cols: string[] }
  | { op: 'rowNumber'; name: string; start?: number }
  | { op: 'transpose' }
  | { op: 'promoteHeader' }
  | { op: 'demoteHeader' }
  | { op: 'editCell'; row: number; col: string; value: string }
  | { op: 'deleteRows'; rows: number[] };

export type Applied = { table: Table; note?: string };

export class StepError extends Error {}

function need(t: Table, name: string): number {
  const i = colIndex(t, name);
  if (i < 0) throw new StepError(`列「${name}」がありません`);
  return i;
}

/** 列の指定（空 = すべての列） */
function colsOf(t: Table, cols: string[]): number[] {
  return cols.length ? cols.map((c) => need(t, c)) : t.headers.map((_, i) => i);
}

const isEmptyRow = (r: string[]) => r.every((v) => (v ?? '').trim() === '');

const collator = new Intl.Collator('ja', { numeric: true, sensitivity: 'base' });

function matcher(cond: FilterCond, value: string, ignoreCase: boolean): (v: string) => boolean {
  const low = (s: string) => (ignoreCase ? s.toLowerCase() : s);
  const val = low(value);
  const num = toNumber(value);
  const cmp = (v: string, f: (a: number, b: number) => boolean) => {
    const a = toNumber(v);
    if (a !== null && num !== null) return f(a, num);
    if (a === null && num === null) return f(collator.compare(v, value), 0);
    return false;
  };
  switch (cond) {
    case 'contains':
      return (v) => low(v).includes(val);
    case 'notContains':
      return (v) => !low(v).includes(val);
    case 'equals':
      return (v) => low(v.trim()) === val.trim();
    case 'notEquals':
      return (v) => low(v.trim()) !== val.trim();
    case 'startsWith':
      return (v) => low(v).startsWith(val);
    case 'endsWith':
      return (v) => low(v).endsWith(val);
    case 'empty':
      return (v) => v.trim() === '';
    case 'notEmpty':
      return (v) => v.trim() !== '';
    case 'gt':
      return (v) => cmp(v, (a, b) => a > b);
    case 'gte':
      return (v) => cmp(v, (a, b) => a >= b);
    case 'lt':
      return (v) => cmp(v, (a, b) => a < b);
    case 'lte':
      return (v) => cmp(v, (a, b) => a <= b);
    case 'regex': {
      const re = safeRegex(value, ignoreCase ? 'i' : '');
      return (v) => re.test(v);
    }
  }
}

/** 正規表現を作る。書き間違いと、極端に遅くなる形（(a+)+ など）は止める */
export function safeRegex(src: string, flags: string): RegExp {
  if (/\([^)]*[+*][^)]*\)[+*{]/.test(src)) throw new StepError('繰り返しを入れ子にした正規表現（例: (a+)+）はとても遅くなるため使えません');
  try {
    return new RegExp(src, flags);
  } catch (e) {
    throw new StepError(`正規表現の書き方が正しくありません（${(e as Error).message}）`);
  }
}

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 置換の \n \t を文字に */
const unescapeRepl = (s: string) => s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');

export function applyStep(t: Table, s: Step): Applied {
  switch (s.op) {
    case 'deleteCols': {
      const del = new Set(s.cols.map((c) => need(t, c)));
      const keep = t.headers.map((_, i) => i).filter((i) => !del.has(i));
      return { table: { headers: keep.map((i) => t.headers[i]), rows: t.rows.map((r) => keep.map((i) => r[i] ?? '')) } };
    }
    case 'reorderCols': {
      const order = s.order.map((c) => colIndex(t, c)).filter((i) => i >= 0);
      const rest = t.headers.map((_, i) => i).filter((i) => !order.includes(i));
      const idx = [...new Set(order), ...rest];
      return { table: { headers: idx.map((i) => t.headers[i]), rows: t.rows.map((r) => idx.map((i) => r[i] ?? '')) } };
    }
    case 'renameCol': {
      const i = need(t, s.from);
      const to = s.to.trim();
      if (!to) throw new StepError('新しい列の名前を入れてください');
      if (t.headers.includes(to) && t.headers[i] !== to) throw new StepError(`「${to}」という列はすでにあります`);
      const headers = t.headers.slice();
      headers[i] = to;
      return { table: { headers, rows: t.rows } };
    }
    case 'sort': {
      const keys = s.keys.map((k) => ({ i: need(t, k.col), desc: !!k.desc, as: k.as ?? 'auto' }));
      // 列ごとに「数として並べるか」を決める（auto: 空でないセルがすべて数なら数）
      const numeric = keys.map((k) => {
        if (k.as === 'number') return true;
        if (k.as === 'text') return false;
        const vals = t.rows.map((r) => r[k.i] ?? '').filter((v) => v.trim() !== '');
        return vals.length > 0 && vals.every((v) => toNumber(v) !== null);
      });
      const idx = t.rows.map((_, i) => i);
      idx.sort((a, b) => {
        for (let n = 0; n < keys.length; n++) {
          const k = keys[n];
          const va = t.rows[a][k.i] ?? '';
          const vb = t.rows[b][k.i] ?? '';
          // 空欄は常に最後
          if (va.trim() === '' || vb.trim() === '') {
            if (va.trim() === vb.trim()) continue;
            return va.trim() === '' ? 1 : -1;
          }
          let c: number;
          if (numeric[n]) c = (toNumber(va) ?? 0) - (toNumber(vb) ?? 0);
          else c = collator.compare(va, vb);
          if (c !== 0) return k.desc ? -c : c;
        }
        return a - b;
      });
      return { table: { headers: t.headers, rows: idx.map((i) => t.rows[i]) } };
    }
    case 'filter': {
      const test = matcher(s.cond, s.value ?? '', !!s.ignoreCase);
      const cols = s.col === '*' ? t.headers.map((_, i) => i) : [need(t, s.col)];
      const anyMode = s.col === '*' && !['notContains', 'notEquals', 'empty'].includes(s.cond);
      const rows = t.rows.filter((r) => (anyMode ? cols.some((i) => test(r[i] ?? '')) : cols.every((i) => test(r[i] ?? ''))));
      return { table: { headers: t.headers, rows }, note: `${t.rows.length - rows.length} 行を除き、${rows.length} 行を残しました` };
    }
    case 'dedupe': {
      const cols = colsOf(t, s.cols);
      const key = (r: string[]) => cols.map((i) => (s.loose ? normalizeCell(r[i] ?? '', ['trim', 'alnumHalf', 'kanaFull', 'spaceHalf', 'collapse', 'lower']) : (r[i] ?? ''))).join('\u0001');
      const seen = new Set<string>();
      const src = s.keep === 'last' ? [...t.rows].reverse() : t.rows;
      const out: string[][] = [];
      for (const r of src) {
        const k = key(r);
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(r);
      }
      if (s.keep === 'last') out.reverse();
      return { table: { headers: t.headers, rows: out }, note: `重複していた ${t.rows.length - out.length} 行を削除しました` };
    }
    case 'removeEmptyRows': {
      const rows = t.rows.filter((r) => !isEmptyRow(r));
      return { table: { headers: t.headers, rows }, note: `空の行を ${t.rows.length - rows.length} 行削除しました` };
    }
    case 'removeEmptyCols': {
      const keep = t.headers.map((_, i) => i).filter((i) => t.rows.some((r) => (r[i] ?? '').trim() !== ''));
      return { table: { headers: keep.map((i) => t.headers[i]), rows: t.rows.map((r) => keep.map((i) => r[i] ?? '')) }, note: `空の列を ${t.headers.length - keep.length} 列削除しました` };
    }
    case 'normalize': {
      const cols = new Set(colsOf(t, s.cols));
      let changed = 0;
      const rows = t.rows.map((r) =>
        r.map((v, i) => {
          if (!cols.has(i)) return v;
          const n = normalizeCell(v ?? '', s.actions);
          if (n !== v) changed++;
          return n;
        }),
      );
      return { table: { headers: t.headers, rows }, note: `${changed} 個のセルを整えました` };
    }
    case 'replace': {
      if (!s.find) throw new StepError('検索する文字を入れてください');
      const cols = new Set(colsOf(t, s.cols));
      const flags = 'g' + (s.ignoreCase ? 'i' : '');
      let re = s.regex ? safeRegex(s.find, flags) : new RegExp(escRe(s.find), flags);
      if (s.whole) re = new RegExp(`^(?:${re.source})$`, flags);
      const repl = s.regex ? unescapeRepl(s.replace) : unescapeRepl(s.replace).replace(/\$/g, '$$$$');
      let count = 0;
      const rows = t.rows.map((r) =>
        r.map((v, i) => {
          if (!cols.has(i)) return v;
          const src = v ?? '';
          const hits = src.match(re)?.length ?? 0;
          if (!hits) return src;
          count += hits;
          return src.replace(re, repl);
        }),
      );
      return { table: { headers: t.headers, rows }, note: `${count} か所を置換しました` };
    }
    case 'split': {
      const i = need(t, s.col);
      const base = t.headers[i];
      let parts: string[][];
      let names: string[];
      let uncertain = 0;
      if (s.mode === 'address') {
        names = ['郵便番号', '都道府県', '市区町村', '町域・番地'];
        parts = t.rows.map((r) => {
          const a = splitAddress(r[i] ?? '');
          if (a.uncertain && (r[i] ?? '').trim()) uncertain++;
          return [a.zip, a.pref, a.city, a.rest];
        });
        if (parts.every((p) => p[0] === '')) {
          names = names.slice(1);
          parts = parts.map((p) => p.slice(1));
        }
      } else if (s.mode === 'name') {
        names = ['姓', '名'];
        parts = t.rows.map((r) => {
          const n = splitName(r[i] ?? '');
          if (n.uncertain) uncertain++;
          return [n.family, n.given];
        });
      } else if (s.mode === 'regex') {
        const re = safeRegex(s.pattern ?? '', '');
        const groups = Math.max(1, new RegExp(`${re.source}|`).exec('')!.length - 1);
        names = Array.from({ length: groups }, (_, k) => `${base}_${k + 1}`);
        parts = t.rows.map((r) => {
          const m = re.exec(r[i] ?? '');
          return names.map((_, k) => (m ? (m[k + 1] ?? '') : ''));
        });
      } else {
        const d = unescapeRepl(s.delim ?? ',');
        if (!d) throw new StepError('区切りの文字を入れてください');
        const split = t.rows.map((r) => (r[i] ?? '').split(d));
        const n = Math.min(50, Math.max(1, ...split.map((p) => p.length)));
        names = Array.from({ length: n }, (_, k) => `${base}_${k + 1}`);
        parts = split.map((p) => names.map((_, k) => (k === n - 1 ? p.slice(k).join(d) : (p[k] ?? ''))));
      }
      const addFlag = s.flag !== false && (s.mode === 'address' || s.mode === 'name');
      if (addFlag) names = [...names, `${base}_要確認`];
      const headersNew = [...t.headers.slice(0, i + (s.keep ? 1 : 0)), ...names, ...t.headers.slice(i + 1)];
      const flagFor = (r: string[]) => {
        if (s.mode === 'address') return splitAddress(r[i] ?? '').uncertain && (r[i] ?? '').trim() ? '要確認' : '';
        return splitName(r[i] ?? '').uncertain ? '要確認' : '';
      };
      const rows = t.rows.map((r, k) => [...r.slice(0, i + (s.keep ? 1 : 0)), ...parts[k], ...(addFlag ? [flagFor(r)] : []), ...r.slice(i + 1)]);
      const note = `「${base}」を ${names.length - (addFlag ? 1 : 0)} 列に分けました` + (uncertain ? `。${uncertain} 行は分け方を推定したので「要確認」の列を見てください` : '');
      return { table: { headers: uniqueHeaders(headersNew), rows }, note };
    }
    case 'merge': {
      if (s.cols.length < 1) throw new StepError('つなげる列を選んでください');
      const idx = s.cols.map((c) => need(t, c));
      const sep = unescapeRepl(s.sep);
      const name = s.name.trim() || idx.map((i) => t.headers[i]).join(sep.trim() || '');
      const at = Math.min(...idx);
      const drop = new Set(s.keep ? [] : idx);
      const merged = t.rows.map((r) => idx.map((i) => r[i] ?? '').filter((v) => v !== '').join(sep));
      const headers: string[] = [];
      const rowsOut: string[][] = t.rows.map(() => []);
      t.headers.forEach((h, i) => {
        if (i === at && !s.keep) {
          headers.push(name);
          rowsOut.forEach((r, k) => r.push(merged[k]));
        }
        if (!drop.has(i)) {
          headers.push(h);
          rowsOut.forEach((r, k) => r.push(t.rows[k][i] ?? ''));
        }
      });
      if (s.keep) {
        headers.push(name);
        rowsOut.forEach((r, k) => r.push(merged[k]));
      }
      return { table: { headers: uniqueHeaders(headers), rows: rowsOut } };
    }
    case 'addCol': {
      const name = s.name.trim() || '新しい列';
      const refs = [...s.template.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
      for (const r of refs) need(t, r);
      const rows = t.rows.map((r) => [...r, s.template.replace(/\{([^{}]+)\}/g, (_, c: string) => r[colIndex(t, c)] ?? '')]);
      return { table: { headers: uniqueHeaders([...t.headers, name]), rows } };
    }
    case 'fillDown': {
      const cols = colsOf(t, s.cols);
      let filled = 0;
      const prev: string[] = [];
      const rows = t.rows.map((r) => {
        const n = r.slice();
        for (const i of cols) {
          if ((n[i] ?? '').trim() === '' && prev[i] !== undefined) {
            n[i] = prev[i];
            filled++;
          } else prev[i] = n[i] ?? '';
        }
        return n;
      });
      return { table: { headers: t.headers, rows }, note: `${filled} 個の空欄を上のセルで埋めました` };
    }
    case 'rowNumber': {
      const start = s.start ?? 1;
      return { table: { headers: uniqueHeaders([s.name.trim() || 'No', ...t.headers]), rows: t.rows.map((r, i) => [String(start + i), ...r]) } };
    }
    case 'transpose': {
      const m = [t.headers, ...t.rows];
      const out = t.headers.map((_, c) => m.map((r) => r[c] ?? ''));
      return { table: { headers: uniqueHeaders(['列名', ...t.rows.map((_, i) => `${i + 1}`)]), rows: out } };
    }
    case 'promoteHeader': {
      if (!t.rows.length) throw new StepError('見出しにする行がありません');
      return { table: { headers: uniqueHeaders(t.rows[0]), rows: t.rows.slice(1) } };
    }
    case 'demoteHeader':
      return { table: { headers: t.headers.map((_, i) => `列${i + 1}`), rows: [t.headers.slice(), ...t.rows] } };
    case 'editCell': {
      const i = need(t, s.col);
      if (s.row < 0 || s.row >= t.rows.length) throw new StepError('その行はありません');
      const rows = t.rows.slice();
      rows[s.row] = rows[s.row].slice();
      rows[s.row][i] = s.value;
      return { table: { headers: t.headers, rows } };
    }
    case 'deleteRows': {
      const del = new Set(s.rows);
      return { table: { headers: t.headers, rows: t.rows.filter((_, i) => !del.has(i)) }, note: `${del.size} 行を削除しました` };
    }
  }
}

/** 手順を順に当てる。途中で失敗したら、そこまでの結果と失敗した理由を返す */
export function applySteps(t: Table, steps: Step[]): { table: Table; error?: string; failedAt?: number; notes: string[] } {
  let cur = t;
  const notes: string[] = [];
  for (let i = 0; i < steps.length; i++) {
    try {
      const r = applyStep(cur, steps[i]);
      cur = r.table;
      if (r.note) notes.push(r.note);
    } catch (e) {
      return { table: cur, error: (e as Error).message, failedAt: i, notes };
    }
  }
  return { table: cur, notes };
}

const COND_LABEL: Record<FilterCond, string> = {
  contains: 'を含む',
  notContains: 'を含まない',
  equals: 'と等しい',
  notEquals: 'と等しくない',
  startsWith: 'で始まる',
  endsWith: 'で終わる',
  empty: '空欄',
  notEmpty: '空欄でない',
  gt: 'より大きい',
  gte: '以上',
  lt: 'より小さい',
  lte: '以下',
  regex: 'に一致（正規表現）',
};
export const FILTER_CONDS = Object.entries(COND_LABEL) as [FilterCond, string][];

const colsText = (c: string[]) => (c.length ? c.map((x) => `「${x}」`).join('') : 'すべての列');

/** 手順の説明（画面の「手順」の欄） */
export function describeStep(s: Step): string {
  switch (s.op) {
    case 'deleteCols':
      return `列を削除: ${colsText(s.cols)}`;
    case 'reorderCols':
      return '列を並べ替え';
    case 'renameCol':
      return `列名を変更: 「${s.from}」→「${s.to}」`;
    case 'sort':
      return `並べ替え: ${s.keys.map((k) => `「${k.col}」${k.desc ? '降順' : '昇順'}`).join('、')}`;
    case 'filter':
      return `絞り込み: ${s.col === '*' ? 'どれかの列' : `「${s.col}」`}が${['empty', 'notEmpty'].includes(s.cond) ? '' : `「${s.value ?? ''}」`}${COND_LABEL[s.cond]}`;
    case 'dedupe':
      return `重複行を削除（${colsText(s.cols)}${s.loose ? '・表記ゆれを無視' : ''}）`;
    case 'removeEmptyRows':
      return '空の行を削除';
    case 'removeEmptyCols':
      return '空の列を削除';
    case 'normalize':
      return `整形（${colsText(s.cols)}）: ${s.actions.length} 種類`;
    case 'replace':
      return `置換: 「${s.find}」→「${s.replace}」（${colsText(s.cols)}）`;
    case 'split':
      return `分割: 「${s.col}」を${s.mode === 'address' ? '住所で' : s.mode === 'name' ? '姓と名に' : s.mode === 'regex' ? '正規表現で' : `「${s.delim}」で`}`;
    case 'merge':
      return `列を結合: ${colsText(s.cols)} →「${s.name}」`;
    case 'addCol':
      return `列を追加: 「${s.name}」`;
    case 'fillDown':
      return `空欄を上のセルで埋める（${colsText(s.cols)}）`;
    case 'rowNumber':
      return `連番の列を追加: 「${s.name}」`;
    case 'transpose':
      return '行と列を入れ替え';
    case 'promoteHeader':
      return '1 行目を見出しに';
    case 'demoteHeader':
      return '見出しを 1 行目のデータに';
    case 'editCell':
      return `セルを編集: ${s.row + 1} 行目「${s.col}」`;
    case 'deleteRows':
      return `${s.rows.length} 行を削除`;
  }
}

/** レシピにしても意味のある手順か（行番号で指す操作は、別のファイルでは使えない） */
export const reusable = (s: Step) => s.op !== 'editCell' && s.op !== 'deleteRows';
