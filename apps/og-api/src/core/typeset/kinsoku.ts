/**
 * 禁則処理の文字リスト（追い出し方式。ぶら下げはしない）。
 * テストからも参照する。
 */

/** 行頭に来てはいけない文字（直前のトークンに結合する） */
export const LINE_START_FORBIDDEN = new Set([
  ...'、。，．・：；？！',
  ...'）〕］｝〉》」』】〙〗〟’”',
  ...'ー',
  ...'ぁぃぅぇぉっゃゅょゎゕゖ',
  ...'ァィゥェォッャュョヮヵヶ',
  ...'々ゝゞヽヾ〻',
  ...'%％',
  ...',.!?:;)]}',
  ...'…‥',
  ...'〜～',
  ...'゛゜',
]);

/** 行末に来てはいけない文字（直後のトークンに結合する） */
export const LINE_END_FORBIDDEN = new Set([
  ...'（〔［｛〈《「『【〘〖〝‘“',
  ...'([{',
  ...'¥￥＄$#＃@＠',
]);

/** 連続したら分離しない記号（…… ―― ── 〜〜 など） */
export const NO_SPLIT_REPEAT = new Set([...'…‥―─—〜～・']);

/** 数字の直後にくっつける単位・助数詞 1 文字 */
export const NUMBER_SUFFIX = new Set([...'年月日時分秒個件円%％']);

/** 通貨記号（直後の数字とくっつける） */
export const CURRENCY = new Set([...'¥￥$＄€£']);

/** 英単語・数値・URL・バージョン番号として 1 まとまりにする半角文字 */
export const ALNUM_RUN = /^[A-Za-z0-9.,:/@#%&+\-_'?=~]$/;

export function isLineStartForbidden(g: string): boolean {
  return LINE_START_FORBIDDEN.has(g);
}
export function isLineEndForbidden(g: string): boolean {
  return LINE_END_FORBIDDEN.has(g);
}

/** カタカナ語（長音含む）。連続している間は分割しない（枠幅を超える場合のみ文字単位で分割） */
export const KATAKANA = /^[\u30A1-\u30FA\u30FC\u31F0-\u31FF]$/;

// ---------------------------------------------------------------------------
// 数量表現（PLAN-phase2 §A）: 前置・数・位取り・単位・後置をつないだ区間は分割しない
// ---------------------------------------------------------------------------

const alt = (xs: string[]) =>
  [...xs].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

export const NUMERIC_PREFIXES = ['¥', '￥', '$', '＄', '€', '£', '第', '約', '計', '全', 'No.', 'Vol.', 'v'];
export const NUMERIC_UNITS = [
  '円', 'ドル', 'ユーロ', '%', '％', '年', 'ヶ月', 'か月', 'カ月', 'ヵ月', '月', '週間', '週', '日', '時間', '時', '分', '秒',
  '個', '件', '人', '名', '社', '回', '倍', '位', '歳', '才', '本', '枚', '台', '冊', '点', '割', '選', 'つ', '種類', '種',
  '記事', 'ページ', '行', '文字', '字', '章', '話', '巻', '号', '版', '世代', '代', '度', '桁', '通', '歩',
  'km', 'cm', 'mm', 'm', 'kg', 'mg', 'g', 'TB', 'GB', 'MB', 'KB', 'px', 'ms', 'fps',
];
export const NUMERIC_SUFFIXES = ['間', '目', '台', '分', '半', '以上', '以下', '未満', '超', '前', '後', '強', '弱'];
export const PLACE_CHARS = '十百千万億兆';

const D = '[0-9０-９]';
const NUM = `(?:${D}(?:[0-9０-９,，.．]*${D})?|[数何幾](?=[${PLACE_CHARS}]))`;
const ONE = `(?:${alt(NUMERIC_PREFIXES)})?${NUM}[${PLACE_CHARS}]*(?:${alt(NUMERIC_UNITS)})?(?:${alt(NUMERIC_SUFFIXES)})?`;

/** 数量表現（範囲 `10〜20万円` `2025-2026年` を含む） */
export const NUMERIC_EXPR = new RegExp(`${ONE}(?:[〜～\\-–]${ONE})?`, 'gu');

/** 1 区間の上限（書記素）。超える場合は位取りと単位の間でだけ分割を許す */
export const MAX_SPAN = 12;

export interface Span {
  /** 書記素インデックス（start 以上 end 未満） */
  start: number;
  end: number;
}

/**
 * 書記素列から「分割禁止区間」（数量表現と、それに隣接する英数字の連なり）を求める。
 * 区間内部の書記素境界では改行しない。
 */
export function noBreakSpans(gs: string[]): Span[] {
  const text = gs.join('');
  const offsetToIdx = new Map<number, number>();
  let off = 0;
  gs.forEach((g, i) => {
    offsetToIdx.set(off, i);
    off += g.length;
  });
  offsetToIdx.set(off, gs.length);
  const spans: Array<Span & { core: Span }> = [];
  NUMERIC_EXPR.lastIndex = 0;
  for (const m of text.matchAll(NUMERIC_EXPR)) {
    if (!m[0]) continue;
    const s0 = offsetToIdx.get(m.index!);
    const e0 = offsetToIdx.get(m.index! + m[0].length);
    if (s0 === undefined || e0 === undefined || e0 - s0 < 2) continue;
    let s = s0;
    let e = e0;
    // 隣接する英数字の連なりも同じ区間に（iPhone16, 10万PV, React19）
    while (s > 0 && ALNUM_RUN.test(gs[s - 1])) s--;
    // 前方は「英字」か「直前も英数字」のときだけ（2026年|11月 を連結しないため）
    while (e < gs.length && ALNUM_RUN.test(gs[e]) && (ALNUM_RUN.test(gs[e - 1]) || /[A-Za-z]/.test(gs[e]))) e++;
    // 長すぎる場合は英数字の連結をやめ、数量表現そのものだけを守る
    if (e - s > MAX_SPAN) {
      s = s0;
      e = e0;
    }
    const last = spans[spans.length - 1];
    if (last && s < last.end) {
      last.end = Math.max(last.end, e);
      continue;
    }
    spans.push({ start: s, end: e, core: { start: s0, end: e0 } });
  }
  // 数量表現そのものが長すぎる場合は、位取りの直後（単位の前）でだけ分割を許す
  const out: Span[] = [];
  for (const sp of spans) {
    if (sp.end - sp.start <= MAX_SPAN) {
      out.push({ start: sp.start, end: sp.end });
      continue;
    }
    let cut = -1;
    for (let i = sp.end - 1; i > sp.start; i--) {
      if (PLACE_CHARS.includes(gs[i - 1]) && !PLACE_CHARS.includes(gs[i])) {
        cut = i;
        break;
      }
    }
    if (cut > 0) out.push({ start: sp.start, end: cut }, { start: cut, end: sp.end });
    else out.push({ start: sp.start, end: sp.end });
  }
  return out;
}
