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
