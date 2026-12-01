/**
 * 整形ツール。すべて「文字列 → 文字列」の純粋な関数。
 */

export type TransformId =
  | 'toHalf'
  | 'toFull'
  | 'alnumToHalf'
  | 'kanaToFull'
  | 'removeNewlines'
  | 'unifyNewlines'
  | 'removeBlankLines'
  | 'removeSpaces'
  | 'trimLines'
  | 'collapseSpaces'
  | 'hiraToKata'
  | 'kataToHira'
  | 'toCommaPeriod'
  | 'toTouten'
  | 'indent';

/** 全角の英数字・記号（！〜～）と全角スペースを半角に。日本語の句読点・かぎ括弧はそのまま */
export function toHalfWidth(text: string): string {
  return text.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');
}

/** 半角の英数字・記号とスペースを全角に */
export function toFullWidth(text: string): string {
  return text.replace(/[\x21-\x7e]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).replace(/ /g, '　');
}

/** 全角の英数字だけ半角に（記号・スペースはそのまま） */
export function alnumToHalf(text: string): string {
  return text.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}

const HALF_KANA = 'ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';
const FULL_KANA = 'ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン';
const HALF_PUNCT: Record<string, string> = { '｡': '。', '｢': '「', '｣': '」', '､': '、', '･': '・' };

/** 半角カタカナを全角に（濁点・半濁点もまとめる） */
export function halfKanaToFull(text: string): string {
  return text.replace(/[｡-ﾝ][ﾞﾟ]?/g, (s) => {
    const base = s[0];
    if (HALF_PUNCT[base]) return HALF_PUNCT[base] + (s[1] ? (s[1] === 'ﾞ' ? '゛' : '゜') : '');
    const i = HALF_KANA.indexOf(base);
    if (i < 0) return s;
    let full = FULL_KANA[i];
    if (s[1] === 'ﾞ') {
      if (full === 'ウ') full = 'ヴ';
      else if (/[カ-トハ-ホ]/.test(full)) full = String.fromCharCode(full.charCodeAt(0) + 1);
      else full += '゛';
    } else if (s[1] === 'ﾟ') {
      if (/[ハ-ホ]/.test(full)) full = String.fromCharCode(full.charCodeAt(0) + 2);
      else full += '゜';
    }
    return full;
  }).replace(/[ﾞﾟ]/g, (c) => (c === 'ﾞ' ? '゛' : '゜'));
}

/** 改行を削除して 1 行に。英単語どうしがくっつく所には半角スペースを入れる */
export function removeNewlines(text: string): string {
  return text.replace(/([A-Za-z0-9,.;:!?])?[ \t]*\r?\n[ \t　]*(?=([A-Za-z0-9])?)/g, (_m, before: string | undefined, after: string | undefined) =>
    before && after ? `${before} ` : (before ?? ''),
  );
}

/** 改行コードを LF にそろえ、3 つ以上続く改行（2 行以上の空行）を空行 1 つにする */
export function unifyNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/\n[ \t　]*(?:\n[ \t　]*){2,}/g, '\n\n');
}

/** 空行を削除 */
export function removeBlankLines(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => l.trim() !== '')
    .join('\n');
}

/** 空白（半角・全角スペース、タブ）をすべて削除。改行は残す */
export function removeSpaces(text: string): string {
  return text.replace(/[ \t 　]/g, '');
}

/** 行頭・行末の空白を削除 */
export function trimLines(text: string): string {
  return text
    .split(/(\r?\n)/)
    .map((part) => (/^\r?\n$/.test(part) ? part : part.replace(/^[ \t　]+|[ \t　]+$/g, '')))
    .join('');
}

/** 連続する空白を 1 つに（全角が含まれるときは全角 1 つ） */
export function collapseSpaces(text: string): string {
  return text.replace(/[ \t　]{2,}/g, (m) => (m.includes('　') ? '　' : ' '));
}

export function hiraToKata(text: string): string {
  return text.replace(/[ぁ-ゖゝゞ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

export function kataToHira(text: string): string {
  return text.replace(/[ァ-ヶヽヾ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** 「、。」→「，．」（公用文・理系レポートの書き方） */
export function toCommaPeriod(text: string): string {
  return text.replace(/、/g, '，').replace(/。/g, '．');
}

/** 「，．」→「、。」 */
export function toTouten(text: string): string {
  return text.replace(/，/g, '、').replace(/．/g, '。');
}

/** 段落の頭を 1 字下げ（すでに空白・かぎ括弧で始まる行と空行はそのまま） */
export function indentParagraphs(text: string): string {
  return text
    .split(/(\r?\n)/)
    .map((part) => (/^\r?\n$/.test(part) || part.trim() === '' || /^[　 「『（(]/.test(part) ? part : `　${part}`))
    .join('');
}

export type TransformDef = { id: TransformId; group: string; label: string; desc: string; fn: (s: string) => string };

export const TRANSFORMS: TransformDef[] = [
  { id: 'toHalf', group: '全角・半角', label: '全角→半角', desc: '英数字・記号・スペースを半角に', fn: toHalfWidth },
  { id: 'toFull', group: '全角・半角', label: '半角→全角', desc: '英数字・記号・スペースを全角に', fn: toFullWidth },
  { id: 'alnumToHalf', group: '全角・半角', label: '英数字だけ半角', desc: 'ＡＢＣ１２３ → ABC123', fn: alnumToHalf },
  { id: 'kanaToFull', group: '全角・半角', label: '半角カナ→全角', desc: 'ｶﾞｲﾄﾞ → ガイド', fn: halfKanaToFull },
  { id: 'removeNewlines', group: '改行', label: '改行を削除', desc: '全体を 1 行に（英単語の間は空白で）', fn: removeNewlines },
  { id: 'unifyNewlines', group: '改行', label: '改行をそろえる', desc: '改行コードを統一し、2 行以上の空行を 1 行に', fn: unifyNewlines },
  { id: 'removeBlankLines', group: '改行', label: '空行を削除', desc: '何も書いていない行を消す', fn: removeBlankLines },
  { id: 'removeSpaces', group: '空白', label: '空白をすべて削除', desc: '半角・全角スペースとタブを消す', fn: removeSpaces },
  { id: 'trimLines', group: '空白', label: '行頭・行末の空白を削除', desc: '字下げや末尾の空白を消す', fn: trimLines },
  { id: 'collapseSpaces', group: '空白', label: '連続する空白を 1 つに', desc: '2 つ以上続く空白をまとめる', fn: collapseSpaces },
  { id: 'indent', group: '空白', label: '段落の頭を 1 字下げ', desc: '各段落の先頭に全角スペース', fn: indentParagraphs },
  { id: 'hiraToKata', group: 'かな', label: 'ひらがな→カタカナ', desc: 'もじかぞえ → モジカゾエ', fn: hiraToKata },
  { id: 'kataToHira', group: 'かな', label: 'カタカナ→ひらがな', desc: 'モジカゾエ → もじかぞえ', fn: kataToHira },
  { id: 'toCommaPeriod', group: '句読点', label: '「、。」→「，．」', desc: '公用文・理系レポート向け', fn: toCommaPeriod },
  { id: 'toTouten', group: '句読点', label: '「，．」→「、。」', desc: '一般的な句読点に', fn: toTouten },
];

export const findTransform = (id: TransformId) => TRANSFORMS.find((t) => t.id === id)!;

/** 選択範囲だけに適用する（範囲が空なら全体） */
export function applyTransform(text: string, id: TransformId, sel?: { start: number; end: number }): { text: string; start: number; end: number } {
  const fn = findTransform(id).fn;
  if (!sel || sel.start === sel.end) {
    const out = fn(text);
    return { text: out, start: 0, end: out.length };
  }
  const mid = fn(text.slice(sel.start, sel.end));
  return { text: text.slice(0, sel.start) + mid + text.slice(sel.end), start: sel.start, end: sel.start + mid.length };
}
