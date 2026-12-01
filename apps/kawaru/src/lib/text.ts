/** 文字の数え方の小道具（結合文字・絵文字を 1 文字として扱う） */

let seg: Intl.Segmenter | null | undefined;

/** 見た目の 1 文字（書記素）ずつに分ける。Intl.Segmenter が無い環境ではコードポイントで分ける */
export function graphemes(s: string): string[] {
  if (seg === undefined) seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('ja', { granularity: 'grapheme' }) : null;
  if (!seg) return Array.from(s);
  const out: string[] = [];
  for (const x of seg.segment(s)) out.push(x.segment);
  return out;
}

export const countGraphemes = (s: string) => graphemes(s).length;

/** 改行を LF にそろえる */
export const normalizeEol = (s: string) => s.replace(/\r\n?/g, '\n');

/** 改行コードを見分ける（ファイル保存のときに元の形で書き戻すため） */
export function detectEol(s: string): 'crlf' | 'lf' | 'cr' {
  if (/\r\n/.test(s)) return 'crlf';
  if (/\r/.test(s)) return 'cr';
  return 'lf';
}
