/** 入力して答えるときの判定（表記のゆれを許す） */
import { plain } from './markup.ts';
import type { Strictness } from './types.ts';

/** 比べるための形にそろえる: 全角半角・大文字小文字・カタカナ→ひらがな・空白・記号（きびしいは全角半角と前後の空白だけ） */
export function normalize(s: string, strict: Strictness = 'normal'): string {
  let t = s.normalize('NFKC').trim();
  if (strict === 'strict') return t.replace(/\s+/g, ' ');
  t = t.toLowerCase();
  t = t.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  t = t.replace(/[\s　]+/g, ' ');
  // 句読点・中黒・かっこ・記号は比べない
  t = t.replace(/[、。,.・!！?？「」『』（）()［］[\]【】〜~\-–—'"“”‘’:：;；]/g, '');
  t = t.replace(/ /g, '');
  if (strict === 'loose') {
    // 長音・小さい字・濁点のちがいも許す
    t = t
      .replace(/ー/g, '')
      .normalize('NFD')
      .replace(/[゙゚]/g, '')
      .normalize('NFC')
      .replace(/[ぁぃぅぇぉっゃゅょゎ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 1));
  }
  return t;
}

/** 答えの候補（／ / ; 、 で区切ると、どれでも正解） */
export function answers(back: string): string[] {
  const p = plain(back).split('\n')[0];
  const list = p
    .split(/[／/;；]|、(?=.)/)
    .map((x) => x.replace(/[（(][^）)]*[）)]/g, '').trim())
    .filter(Boolean);
  const whole = plain(back).replace(/\n/g, ' ').trim();
  return Array.from(new Set([whole, ...list]));
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

export type Verdict = 'exact' | 'close' | 'wrong';

/** 入力が正解か。close は 1 文字ちがい（5 文字以上の答え）や大きなゆれ */
export function judge(input: string, back: string, strict: Strictness = 'normal'): Verdict {
  const x = normalize(input, strict);
  if (!x) return 'wrong';
  let best: Verdict = 'wrong';
  for (const a of answers(back)) {
    const y = normalize(a, strict);
    if (!y) continue;
    if (x === y) return 'exact';
    if (strict !== 'strict' && normalize(input, 'loose') === normalize(a, 'loose')) best = 'close';
    const tol = strict === 'strict' ? 0 : y.length >= 8 ? 2 : y.length >= 4 ? 1 : 0;
    if (tol && levenshtein(x, y) <= tol) best = 'close';
  }
  return best;
}
