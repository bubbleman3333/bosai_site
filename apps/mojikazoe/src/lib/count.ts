/**
 * 文字数・バイト数・行数などの基本カウント。DOM に触れない純粋な関数だけ。
 *
 * 「1 文字」は見た目の 1 文字（書記素クラスタ）で数える。絵文字の 👨‍👩‍👧 や国旗 🇯🇵、
 * 濁点の合成文字も 1 文字。改行は CRLF・CR・LF のどれでも 1 文字（1 改行）として扱う。
 */

let graphemeSeg: Intl.Segmenter | null | undefined;
let wordSeg: Intl.Segmenter | null | undefined;

function getGraphemeSeg(): Intl.Segmenter | null {
  if (graphemeSeg === undefined) {
    graphemeSeg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('ja', { granularity: 'grapheme' }) : null;
  }
  return graphemeSeg;
}

export function getWordSeg(): Intl.Segmenter | null {
  if (wordSeg === undefined) {
    wordSeg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  }
  return wordSeg;
}

/** 改行を LF にそろえる */
export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

/** 見た目の 1 文字ずつに分ける（Intl.Segmenter が無い環境ではコードポイント単位） */
export function graphemes(text: string): string[] {
  const seg = getGraphemeSeg();
  if (!seg) return Array.from(text);
  const out: string[] = [];
  for (const s of seg.segment(text)) out.push(s.segment);
  return out;
}

/** 空白とみなす文字（半角・全角スペース、タブ、ゼロ幅でない各種スペース） */
export const SPACE_RE = /^[ \t  -   　]$/;

export const isSpace = (g: string) => SPACE_RE.test(g);

/** 半角として数える文字（ASCII の印字可能文字・半角カナ・半角スペース） */
export function isHalfWidth(g: string): boolean {
  if (g.length !== 1) return false;
  const c = g.charCodeAt(0);
  return (c >= 0x20 && c <= 0x7e) || (c >= 0xff61 && c <= 0xff9f) || c === 0x09;
}

/** UTF-8 のバイト数 */
export function utf8Bytes(text: string): number {
  let n = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

/**
 * Shift_JIS 換算のバイト数（近似）。ASCII と半角カナは 1、それ以外は 2 バイト。
 * Shift_JIS で表せない文字（絵文字など）も 2 バイトとして数える。改行は LF の 1 バイト。
 */
export function sjisBytes(text: string): number {
  let n = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 || (c >= 0xff61 && c <= 0xff9f) ? 1 : 2;
  }
  return n;
}

export type Stats = {
  /** 空白・改行を含む文字数 */
  total: number;
  /** 改行を除く（空白は含む） */
  noNewline: number;
  /** 空白・改行を除く */
  noSpace: number;
  /** 全角換算（半角文字を 0.5 として数える。空白・改行は除く） */
  fullWidthEq: number;
  /** 半角換算（全角を 2・半角を 1。改行は除く。Google 広告などの数え方） */
  halfWidthUnits: number;
  bytesUtf8: number;
  bytesSjis: number;
  /** 行数（空行を含む） */
  lines: number;
  /** 空でない行の数（改行で区切られた段落） */
  paragraphs: number;
  /** 空行の数 */
  blankLines: number;
  /** 単語数（日本語は Intl.Segmenter の分かち書き、英語は空白区切りに相当） */
  words: number;
  /** 文の数（。！？ などで終わるまとまり） */
  sentences: number;
  /** 空白の数（半角・全角） */
  spaces: number;
  /** 黙読の目安（分） */
  readMinutes: number;
  /** 音読・スピーチの目安（分） */
  speakMinutes: number;
};

/** 黙読: 1 分あたり 500 字、話す: 1 分あたり 300 字（アナウンサーの原稿読みの目安） */
export const READ_CPM = 500;
export const SPEAK_CPM = 300;

export function countWords(text: string): number {
  const seg = getWordSeg();
  if (!seg) return (text.match(/[^\s]+/g) ?? []).length;
  let n = 0;
  for (const s of seg.segment(text)) if (s.isWordLike) n++;
  return n;
}

export function computeStats(input: string): Stats {
  const text = normalizeNewlines(input);
  const gs = graphemes(text);
  let newlines = 0;
  let spaces = 0;
  let fullEq = 0;
  let halfUnits = 0;
  for (const g of gs) {
    if (g === '\n') {
      newlines++;
      continue;
    }
    const sp = isSpace(g);
    if (sp) spaces++;
    const half = isHalfWidth(g);
    halfUnits += half ? 1 : 2;
    if (!sp) fullEq += half ? 0.5 : 1;
  }
  const lineArr = text === '' ? [] : text.split('\n');
  const paragraphs = lineArr.filter((l) => l.trim() !== '').length;
  const noSpace = gs.length - newlines - spaces;
  return {
    total: gs.length,
    noNewline: gs.length - newlines,
    noSpace,
    fullWidthEq: fullEq,
    halfWidthUnits: halfUnits,
    bytesUtf8: utf8Bytes(text),
    bytesSjis: sjisBytes(text),
    lines: lineArr.length,
    paragraphs,
    blankLines: lineArr.length - paragraphs,
    words: countWords(text),
    sentences: splitSentences(text).filter((s) => s.text.trim() !== '').length,
    spaces,
    readMinutes: noSpace / READ_CPM,
    speakMinutes: noSpace / SPEAK_CPM,
  };
}

export type CountBasis = 'total' | 'noNewline' | 'noSpace';

export const BASIS_LABEL: Record<CountBasis, string> = {
  total: '空白・改行を含む',
  noNewline: '改行を除く',
  noSpace: '空白・改行を除く',
};

export function countBy(stats: Stats, basis: CountBasis): number {
  return stats[basis];
}

/** 「約 2 分 30 秒」「1 分未満」などの表示 */
export function formatMinutes(min: number): string {
  if (min <= 0) return '0 秒';
  const sec = Math.round(min * 60);
  if (sec < 60) return `約 ${Math.max(sec, 1)} 秒`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `約 ${h} 時間 ${m % 60} 分`;
  }
  // 10 秒単位に丸める
  const s10 = Math.round(s / 10) * 10;
  return s10 === 0 ? `約 ${m} 分` : s10 === 60 ? `約 ${m + 1} 分` : `約 ${m} 分 ${s10} 秒`;
}

export const fmt = (n: number) => n.toLocaleString('ja-JP');

// ---- 文の分割 ----------------------------------------------------------

export type Sentence = { start: number; end: number; text: string; /** 文末記号で終わっているか */ terminated: boolean };

const OPEN = '「『（(【〔［[〈《｛{“‘';
const CLOSE = '」』）)】〕］]〉》｝}”’';
const TERM = '。！？!?．';

/**
 * 文に分ける。文末は 。！？!?． と改行。かぎ括弧などの中の「。」では切らない（会話文を 1 文として扱う）。
 * 文末記号のすぐ後ろの閉じ括弧・連続する文末記号は同じ文に含める。
 * 半角ピリオド「.」は、後ろが空白・改行・文末のときだけ文末とみなす（数字の小数点や URL では切らない）。
 */
export function splitSentences(input: string): Sentence[] {
  const text = input;
  const out: Sentence[] = [];
  let start = 0;
  let depth = 0;
  const push = (end: number, terminated: boolean) => {
    if (end > start) out.push({ start, end, text: text.slice(start, end), terminated });
    start = end;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n' || ch === '\r') {
      push(i, false);
      start = i + 1;
      depth = 0;
      continue;
    }
    if (OPEN.includes(ch)) {
      depth++;
      continue;
    }
    if (CLOSE.includes(ch)) {
      if (depth > 0) depth--;
      continue;
    }
    if (depth > 0) continue;
    const isTerm = TERM.includes(ch) || (ch === '.' && (i + 1 >= text.length || /[\s]/.test(text[i + 1])) && !/\d/.test(text[i - 1] ?? ''));
    if (!isTerm) continue;
    let j = i + 1;
    while (j < text.length && (TERM.includes(text[j]) || CLOSE.includes(text[j]))) j++;
    push(j, true);
    // 文の間の空白は次の文に含めない
    while (start < text.length && (text[start] === ' ' || text[start] === '　')) start++;
    i = start - 1;
  }
  push(text.length, false);
  return out;
}

export { OPEN as OPEN_BRACKETS, CLOSE as CLOSE_BRACKETS };
