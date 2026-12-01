/**
 * 複数の置換ルールを順番に。正規表現はオプション。
 * 正規表現は「安全に」: 書き間違いは画面に理由を出して止める。極端に遅くなる書き方（(a+)+ のような入れ子の繰り返し、
 * 繰り返しの中の後方参照など）は実行せずに知らせる。置換の回数にも上限を設け、ブラウザが固まらないようにする。
 */

export type Rule = { from: string; to: string; regex: boolean; ignoreCase: boolean; on: boolean };
export const emptyRule = (): Rule => ({ from: '', to: '', regex: false, ignoreCase: false, on: true });

export const MAX_PATTERN = 500;
export const MAX_REPLACEMENTS = 200_000;

/** \n・\t・\\ を改行・タブ・\ にする（置換後の文字・正規表現でない検索文字で使う） */
export function unescapeSimple(s: string): string {
  return s.replace(/\\([nt\\])/g, (_m, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : '\\'));
}

export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export type RegexCheck = { ok: true; re: RegExp } | { ok: false; reason: string };

/** 遅くなりやすい書き方（入れ子の繰り返し）を見つける */
export function riskyReason(pattern: string): string | null {
  if (pattern.length > MAX_PATTERN) return `正規表現が長すぎます（${MAX_PATTERN} 文字まで）`;
  // 文字クラスとエスケープを取りのぞいた形で調べる
  const p = pattern.replace(/\\./g, 'x').replace(/\[(?:\\.|[^\]\\])*\]/g, 'x');
  // ( ... + ... ) の後ろにさらに + * {n,} がつく入れ子の繰り返し: (a+)+ (a*)* (\w+\s?)* など
  const stack: { quant: boolean; alt: boolean }[] = [];
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '(') stack.push({ quant: false, alt: false });
    else if (c === ')') {
      const g = stack.pop();
      const after = p.slice(i + 1);
      const outerQuant = /^(?:[+*]|\{\d+,\d*\})/.test(after);
      if (g && outerQuant && (g.quant || g.alt)) return '繰り返しの中に繰り返しや「|」がある書き方（例: (a+)+）は、とても遅くなることがあるので実行しません';
      if (g && stack.length && (g.quant || outerQuant)) stack[stack.length - 1].quant = true;
    } else if ((c === '+' || c === '*' || (c === '{' && /^\{\d+,\d*\}/.test(p.slice(i)))) && stack.length) stack[stack.length - 1].quant = true;
    else if (c === '|' && stack.length) stack[stack.length - 1].alt = true;
  }
  if (/\\[1-9]/.test(pattern) && /[+*]/.test(pattern)) return '後方参照（\\1 など）と繰り返しを一緒に使う書き方は、遅くなることがあるので実行しません';
  return null;
}

/** 正規表現を作る。書き間違い・危ない書き方なら理由を返す */
export function buildRegex(pattern: string, ignoreCase: boolean): RegexCheck {
  if (!pattern) return { ok: false, reason: '検索する文字が空です' };
  const risky = riskyReason(pattern);
  if (risky) return { ok: false, reason: risky };
  try {
    return { ok: true, re: new RegExp(pattern, `g${ignoreCase ? 'i' : ''}u`) };
  } catch (e) {
    return { ok: false, reason: `正規表現の書き方が正しくありません（${(e as Error).message.replace(/^Invalid regular expression: /, '')}）` };
  }
}

export type ReplaceResult = { text: string; counts: number[]; errors: (string | null)[] };

/** ルールを上から順に当てる。各ルールの置換数と、エラー（あれば）を返す */
export function applyRules(text: string, rules: Rule[], opts: { escapes?: boolean } = {}): ReplaceResult {
  const escapes = opts.escapes ?? true;
  let out = text;
  const counts: number[] = [];
  const errors: (string | null)[] = [];
  for (const r of rules) {
    if (!r.on || r.from === '') {
      counts.push(0);
      errors.push(null);
      continue;
    }
    const to = escapes ? unescapeSimple(r.to) : r.to;
    let re: RegExp;
    if (r.regex) {
      const b = buildRegex(r.from, r.ignoreCase);
      if (!b.ok) {
        counts.push(0);
        errors.push(b.reason);
        continue;
      }
      re = b.re;
    } else {
      const from = escapes ? unescapeSimple(r.from) : r.from;
      re = new RegExp(escapeRegExp(from), `g${r.ignoreCase ? 'i' : ''}u`);
    }
    let n = 0;
    let stopped = false;
    const next = out.replace(re, (...args: unknown[]) => {
      n++;
      const m = args[0] as string;
      if (n > MAX_REPLACEMENTS) {
        stopped = true;
        return m;
      }
      if (!r.regex) return to;
      // $1・$<name>・$& を展開（$$ は $）
      const hasNamed = typeof args[args.length - 1] === 'object' && args[args.length - 1] !== null;
      const groups = (hasNamed ? args[args.length - 1] : {}) as Record<string, string | undefined>;
      const caps = args.slice(1, hasNamed ? -3 : -2) as (string | undefined)[];
      return to.replace(/\$(\$|&|\d{1,2}|<([^>]+)>)/g, (all, k: string, name?: string) => {
        if (k === '$') return '$';
        if (k === '&') return m;
        if (name !== undefined) return groups[name] ?? '';
        const idx = Number(k);
        return idx >= 1 && idx <= caps.length ? (caps[idx - 1] ?? '') : all;
      });
    });
    out = next;
    counts.push(Math.min(n, MAX_REPLACEMENTS));
    errors.push(stopped ? `置換が ${MAX_REPLACEMENTS.toLocaleString()} 回を超えたので、そこで止めました` : null);
  }
  return { text: out, counts, errors };
}

/** 「検索,置換」を 1 行ずつ書いた表（CSV・TSV）からルールを読む */
export function rulesFromTable(src: string): Rule[] {
  return src
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .map((l) => {
      const sep = l.includes('\t') ? '\t' : ',';
      const i = l.indexOf(sep);
      const from = i < 0 ? l : l.slice(0, i);
      const to = i < 0 ? '' : l.slice(i + 1);
      return { ...emptyRule(), from, to };
    });
}
