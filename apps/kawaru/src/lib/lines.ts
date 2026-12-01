/**
 * 行・改行・空白の整形。入力は改行を LF にそろえてから扱う。
 */
import { graphemes } from './text.ts';

const lines = (s: string) => s.split('\n');

// ---- 改行 ----

export type JoinWith = 'none' | 'space' | 'auto';

/** 2 行をつなぐときのあいだの文字。auto: 英数字どうしのときだけ半角スペース */
function joiner(a: string, b: string, mode: JoinWith): string {
  if (mode === 'none') return '';
  if (mode === 'space') return ' ';
  const l = a.slice(-1);
  const r = b.slice(0, 1);
  return /[A-Za-z0-9,.;:!?)\]]/.test(l) && /[A-Za-z0-9(\[]/.test(r) ? ' ' : '';
}

/** 改行をすべて消す */
export function removeNewlines(text: string, mode: JoinWith = 'auto'): string {
  const ls = lines(text).map((l) => l.trim());
  let out = '';
  for (const l of ls) {
    if (!l) continue;
    out += out ? joiner(out, l, mode) + l : l;
  }
  return out;
}

/** 段落の中の改行だけ消す（空行で区切った段落は残す）。PDF からコピーした文章に */
export function joinParagraphLines(text: string, mode: JoinWith = 'auto'): string {
  return text
    .split(/\n[ \t\u3000]*\n+/)
    .map((p) => removeNewlines(p, mode))
    .filter((p, i, arr) => p !== '' || i < arr.length - 1)
    .join('\n\n');
}

/** 文末（。！？）のあとで改行する */
export function breakAfterSentences(text: string): string {
  return text
    .replace(/([。！？])(?![」』）)\n。！？])[ \t\u3000]*/g, '$1\n')
    .replace(/([。！？][」』）)]+)(?![\n」』）)])[ \t\u3000]*/g, '$1\n')
    .replace(/\n+$/, '');
}

/** 指定の文字数で折り返す（結合文字・絵文字は 1 文字。行頭禁則は簡易: 句読点・閉じかっこを前の行に残す） */
export function wrapLines(text: string, width: number, kinsoku = true): string {
  const w = Math.max(1, Math.floor(width));
  const NO_HEAD = '、。，．,.)）」』】〕〉》！？!?ー・：；:;ゃゅょっぁぃぅぇぉャュョッァィゥェォ';
  return lines(text)
    .map((line) => {
      const g = graphemes(line);
      if (g.length <= w) return line;
      const rows: string[] = [];
      let cur: string[] = [];
      for (let i = 0; i < g.length; i++) {
        cur.push(g[i]);
        if (cur.length >= w) {
          // 次の文字が行頭に来てはいけない文字なら、この行にぶら下げる（1 文字まで）
          if (kinsoku && g[i + 1] && NO_HEAD.includes(g[i + 1])) {
            cur.push(g[i + 1]);
            i++;
          }
          rows.push(cur.join(''));
          cur = [];
        }
      }
      if (cur.length) rows.push(cur.join(''));
      return rows.join('\n');
    })
    .join('\n');
}

// ---- 空白・空行 ----

export type SpaceKind = { half: boolean; full: boolean; tab: boolean };
const spaceClass = (k: SpaceKind) => `[${k.half ? ' \\u00a0' : ''}${k.full ? '\\u3000' : ''}${k.tab ? '\\t' : ''}]`;

export type SpaceMode = 'all' | 'edges' | 'collapse' | 'between-ja';

/**
 * 空白を消す・まとめる。
 * all: すべて消す / edges: 行頭・行末だけ / collapse: 続いた空白を 1 つに / between-ja: 日本語の文字のあいだの空白だけ消す
 */
export function removeSpaces(text: string, mode: SpaceMode, k: SpaceKind = { half: true, full: true, tab: true }): string {
  if (!k.half && !k.full && !k.tab) return text;
  const cls = spaceClass(k);
  switch (mode) {
    case 'all':
      return text.replace(new RegExp(`${cls}+`, 'g'), '');
    case 'edges':
      return lines(text)
        .map((l) => l.replace(new RegExp(`^${cls}+|${cls}+$`, 'g'), ''))
        .join('\n');
    case 'collapse':
      return text.replace(new RegExp(`${cls}{2,}`, 'g'), (m) => (m.includes('\u3000') && !m.includes(' ') ? '\u3000' : ' '));
    case 'between-ja': {
      const ja = '[\\u3000-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff\\uff01-\\uff60]';
      return text.replace(new RegExp(`(${ja})${cls}+(?=${ja})`, 'gu'), '$1');
    }
  }
}

/** タブ → 空白（width 個）。行頭からの位置にあわせて、タブ位置までそろえる */
export function tabsToSpaces(text: string, width = 4): string {
  const w = Math.max(1, Math.min(16, Math.floor(width)));
  return lines(text)
    .map((l) => {
      let col = 0;
      let out = '';
      for (const g of graphemes(l)) {
        if (g === '\t') {
          const n = w - (col % w);
          out += ' '.repeat(n);
          col += n;
        } else {
          out += g;
          col++;
        }
      }
      return out;
    })
    .join('\n');
}

/** 行頭の空白（width 個ずつ）→ タブ */
export function spacesToTabs(text: string, width = 4): string {
  const w = Math.max(1, Math.min(16, Math.floor(width)));
  return lines(text)
    .map((l) => l.replace(/^ +/, (m) => '\t'.repeat(Math.floor(m.length / w)) + ' '.repeat(m.length % w)))
    .join('\n');
}

/** 全角スペース⇔半角スペース */
export const fullSpaceToHalf = (t: string) => t.replace(/\u3000/g, ' ');

export type EmptyMode = 'all' | 'collapse' | 'edges';

/** 空行を消す。all: すべて / collapse: 続いた空行を 1 つに / edges: 先頭と末尾の空行だけ。空白だけの行も空行とみなす */
export function removeEmptyLines(text: string, mode: EmptyMode = 'all'): string {
  const ls = lines(text);
  const blank = (l: string) => /^[\s\u3000]*$/.test(l);
  if (mode === 'all') return ls.filter((l) => !blank(l)).join('\n');
  if (mode === 'edges') {
    let a = 0;
    let b = ls.length;
    while (a < b && blank(ls[a])) a++;
    while (b > a && blank(ls[b - 1])) b--;
    return ls.slice(a, b).join('\n');
  }
  const out: string[] = [];
  for (const l of ls) {
    if (blank(l) && out.length && blank(out[out.length - 1])) continue;
    out.push(blank(l) ? '' : l);
  }
  return out.join('\n');
}

// ---- 重複・並べ替え ----

export type DedupeOpts = { ignoreCase: boolean; trim: boolean; keepEmpty: boolean; mode: 'first' | 'unique-only' | 'dup-only' };

/** 重複した行を消す。first: 最初の 1 行を残す / unique-only: 1 回しか出ない行だけ残す / dup-only: 重複していた行だけ（1 行ずつ） */
export function dedupeLines(text: string, o: DedupeOpts): { text: string; removed: number } {
  const ls = lines(text);
  const key = (l: string) => {
    let k = o.trim ? l.trim() : l;
    if (o.ignoreCase) k = k.toLowerCase();
    return k;
  };
  const count = new Map<string, number>();
  for (const l of ls) count.set(key(l), (count.get(key(l)) ?? 0) + 1);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of ls) {
    const k = key(l);
    if (o.keepEmpty && k === '') {
      out.push(l);
      continue;
    }
    if (o.mode === 'unique-only') {
      if (count.get(k) === 1) out.push(l);
      continue;
    }
    if (o.mode === 'dup-only' && count.get(k)! < 2) continue;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(l);
  }
  return { text: out.join('\n'), removed: ls.length - out.length };
}

export type SortMode = 'aiueo' | 'numeric' | 'length' | 'codepoint' | 'reverse' | 'shuffle';

const collator = () => new Intl.Collator('ja', { numeric: true, sensitivity: 'base' });

/** 行の先頭にある数（-1.5・1,234・全角も）。無ければ null */
export function leadingNumber(l: string): number | null {
  const m = l
    .replace(/[０-９．－]/g, (c) => (c === '．' ? '.' : c === '－' ? '-' : String.fromCharCode(c.charCodeAt(0) - 0xfee0)))
    .match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!m) return null;
  return Number(m[0].replace(/,/g, ''));
}

/**
 * 行を並べ替える。
 * aiueo: あいうえお順（ひらがな・カタカナは同じに、数字は数の大きさで） / numeric: 行の中の最初の数で / length: 文字数で /
 * codepoint: 文字コード順 / reverse: 今の順の逆 / shuffle: ランダム
 */
export function sortLines(text: string, mode: SortMode, o: { desc?: boolean; skipEmpty?: boolean; random?: () => number } = {}): string {
  let ls = lines(text);
  if (o.skipEmpty) ls = ls.filter((l) => l.trim() !== '');
  const dir = o.desc ? -1 : 1;
  switch (mode) {
    case 'aiueo': {
      const c = collator();
      ls = ls.map((l, i) => ({ l, i })).sort((a, b) => dir * c.compare(a.l, b.l) || a.i - b.i).map((x) => x.l);
      break;
    }
    case 'numeric': {
      const c = collator();
      ls = ls
        .map((l, i) => ({ l, i, n: leadingNumber(l) }))
        .sort((a, b) => {
          // 数の無い行は最後に
          if (a.n === null && b.n === null) return c.compare(a.l, b.l) || a.i - b.i;
          if (a.n === null) return 1;
          if (b.n === null) return -1;
          return dir * (a.n - b.n) || a.i - b.i;
        })
        .map((x) => x.l);
      break;
    }
    case 'length':
      ls = ls.map((l, i) => ({ l, i, n: graphemes(l).length })).sort((a, b) => dir * (a.n - b.n) || a.i - b.i).map((x) => x.l);
      break;
    case 'codepoint':
      ls = ls.map((l, i) => ({ l, i })).sort((a, b) => dir * (a.l < b.l ? -1 : a.l > b.l ? 1 : 0) || a.i - b.i).map((x) => x.l);
      break;
    case 'reverse':
      ls = ls.reverse();
      break;
    case 'shuffle': {
      const r = o.random ?? Math.random;
      for (let i = ls.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [ls[i], ls[j]] = [ls[j], ls[i]];
      }
      break;
    }
  }
  return ls.join('\n');
}

// ---- 行頭・行末・番号 ----

export function addAffix(text: string, o: { prefix: string; suffix: string; skipEmpty: boolean }): string {
  return lines(text)
    .map((l) => (o.skipEmpty && l.trim() === '' ? l : o.prefix + l + o.suffix))
    .join('\n');
}

/** 行頭・行末から指定の文字列を取る（付けたものを外す） */
export function removeAffix(text: string, o: { prefix: string; suffix: string }): string {
  return lines(text)
    .map((l) => {
      let x = l;
      if (o.prefix && x.startsWith(o.prefix)) x = x.slice(o.prefix.length);
      if (o.suffix && x.endsWith(o.suffix)) x = x.slice(0, x.length - o.suffix.length);
      return x;
    })
    .join('\n');
}

export type NumberOpts = { start: number; step: number; format: string; pad: number; skipEmpty: boolean };

/** 行頭に番号を付ける。format の {n} が番号（例: 「{n}. 」「({n}) 」「第{n}条 」） */
export function numberLines(text: string, o: NumberOpts): string {
  let n = o.start;
  const fmt = o.format.includes('{n}') ? o.format : `{n}${o.format}`;
  return lines(text)
    .map((l) => {
      if (o.skipEmpty && l.trim() === '') return l;
      const s = String(n).padStart(Math.max(0, Math.min(10, o.pad)), '0');
      n += o.step;
      return fmt.split('{n}').join(s) + l;
    })
    .join('\n');
}

/** 行頭の番号（1. ・(1) ・① ・1) など）を外す */
export function removeNumbering(text: string): string {
  return lines(text)
    .map((l) => l.replace(/^(\s*)(?:[0-9０-９]+[.．、)）:：]\s?|[(（][0-9０-９]+[)）]\s?|[①-⑳]\s?|[・•]\s?|[-*]\s)/, '$1'))
    .join('\n');
}

/** 行を区切り文字でつなげる（行 → カンマ区切り など） */
export function joinLines(text: string, sep: string, skipEmpty = true): string {
  return lines(text)
    .filter((l) => !skipEmpty || l.trim() !== '')
    .join(sep);
}

/** 区切り文字で行に分ける（カンマ区切り → 1 行ずつ など） */
export function splitToLines(text: string, sep: string, trim = true): string {
  if (!sep) return text;
  return text
    .split(sep)
    .map((x) => (trim ? x.trim() : x))
    .join('\n');
}

/** 文字の並びを逆にする（絵文字・結合文字は崩さない） */
export const reverseText = (t: string) =>
  lines(t)
    .map((l) => graphemes(l).reverse().join(''))
    .join('\n');
