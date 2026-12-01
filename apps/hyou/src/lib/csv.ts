/**
 * CSV・TSV の読み書き。RFC 4180 に沿いつつ、現場のゆるい CSV も読む。
 * - 引用符の中の区切り・改行・"" を正しく読む。CRLF・LF・CR のどれでも
 * - 区切り（, タブ ; |）は先頭の数十行から自動で見分ける
 * - 引用符の閉じ忘れは、そこから最後までを 1 つのセルにせず、行の終わりで区切り直す
 */

export type Delim = ',' | '\t' | ';' | '|';
export const DELIMS: [Delim, string][] = [
  [',', 'カンマ（,）'],
  ['\t', 'タブ'],
  [';', 'セミコロン（;）'],
  ['|', '縦棒（|）'],
];

/** 引用符の外にある区切りの数を、先頭の行ごとに数えて、いちばんそろっているものを選ぶ */
export function detectDelimiter(text: string): Delim {
  const sample = text.slice(0, 64 * 1024);
  const cands: Delim[] = [',', '\t', ';', '|'];
  const counts: Record<string, number[]> = { ',': [], '\t': [], ';': [], '|': [] };
  let inQ = false;
  let cur: Record<string, number> = { ',': 0, '\t': 0, ';': 0, '|': 0 };
  let lines = 0;
  for (let i = 0; i < sample.length && lines < 50; i++) {
    const c = sample[i];
    if (c === '"') {
      if (inQ && sample[i + 1] === '"') i++;
      else inQ = !inQ;
    } else if (!inQ && (c === '\n' || c === '\r')) {
      if (c === '\r' && sample[i + 1] === '\n') i++;
      for (const d of cands) counts[d].push(cur[d]);
      cur = { ',': 0, '\t': 0, ';': 0, '|': 0 };
      lines++;
    } else if (!inQ && c in cur) cur[c]++;
  }
  if (lines < 50 && Object.values(cur).some((v) => v > 0)) for (const d of cands) counts[d].push(cur[d]);
  let best: Delim = ',';
  let bestScore = -1;
  for (const d of cands) {
    const arr = counts[d];
    if (!arr.length) continue;
    const nonzero = arr.filter((x) => x > 0);
    if (!nonzero.length) continue;
    // 最頻の数と、その数の行の割合
    const freq = new Map<number, number>();
    for (const x of arr) freq.set(x, (freq.get(x) ?? 0) + 1);
    let mode = 0;
    let modeN = 0;
    for (const [k, v] of freq) if (k > 0 && v > modeN) [mode, modeN] = [k, v];
    const score = (modeN / arr.length) * 10 + Math.min(mode, 10) * 0.1 + (d === ',' ? 0.05 : d === '\t' ? 0.04 : 0);
    if (score > bestScore) [best, bestScore] = [d, score];
  }
  return best;
}

export type ParseOptions = { delimiter?: Delim | 'auto'; quote?: string };
export type ParseResult = { rows: string[][]; delimiter: Delim; warnings: string[] };

export function parseCsv(text: string, opt: ParseOptions = {}): ParseResult {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const delimiter = !opt.delimiter || opt.delimiter === 'auto' ? detectDelimiter(text) : opt.delimiter;
  const q = opt.quote ?? '"';
  const rows: string[][] = [];
  const warnings: string[] = [];
  let row: string[] = [];
  let field = '';
  let i = 0;
  const n = text.length;
  let fieldStart = true;
  let quoted = false;
  let quoteOpenedAt = -1;

  const endField = () => {
    row.push(field);
    field = '';
    fieldStart = true;
    quoted = false;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  while (i < n) {
    const c = text[i];
    if (fieldStart && c === q) {
      // 引用符で始まるセル
      quoted = true;
      fieldStart = false;
      quoteOpenedAt = i;
      i++;
      let closed = false;
      while (i < n) {
        const d = text[i];
        if (d === q) {
          if (text[i + 1] === q) {
            field += q;
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        field += d;
        i++;
      }
      if (!closed && /[\r\n]/.test(text.slice(quoteOpenedAt + 1))) {
        // 閉じ忘れ: 開いた引用符を文字として扱い、その行を読み直す
        warnings.push(`${rows.length + 1} 行目に閉じていない引用符（"）があります。引用符を文字として読みました`);
        field = q;
        i = quoteOpenedAt + 1;
        quoted = false;
        continue;
      }
      // 閉じ引用符のあとに区切り・改行以外が続くときは、そのまま足す（ゆるい CSV）
      continue;
    }
    if (c === delimiter) {
      endField();
      i++;
      continue;
    }
    if (c === '\r' || c === '\n') {
      endRow();
      i += c === '\r' && text[i + 1] === '\n' ? 2 : 1;
      continue;
    }
    field += c;
    fieldStart = false;
    i++;
  }
  // 最後の行（末尾の改行のあとは行を作らない）
  if (!fieldStart || quoted || row.length > 0 || field !== '') endRow();
  return { rows, delimiter, warnings };
}

export type StringifyOptions = {
  delimiter?: string;
  eol?: '\r\n' | '\n';
  /** すべてのセルを引用符で囲む */
  quoteAll?: boolean;
  /** 先頭が = + - @ のセルに ' を付ける（表計算ソフトで数式として動かないように） */
  guardFormula?: boolean;
};

export function stringifyCsv(rows: string[][], opt: StringifyOptions = {}): string {
  const d = opt.delimiter ?? ',';
  const eol = opt.eol ?? '\r\n';
  const esc = (v: string) => {
    let s = v ?? '';
    if (opt.guardFormula && /^[=+\-@\t\r]/.test(s) && !/^[-+]?\d/.test(s)) s = `'${s}`;
    if (opt.quoteAll || s.includes(d) || s.includes('"') || s.includes('\n') || s.includes('\r') || /^\s|\s$/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return rows.map((r) => r.map(esc).join(d)).join(eol) + (rows.length ? eol : '');
}
