/**
 * 文字種の内訳と、よく使う語の出現回数。
 */

import { getWordSeg, graphemes, normalizeNewlines } from './count.ts';

export type CharKind = 'hiragana' | 'katakana' | 'kanji' | 'alpha' | 'digit' | 'punct' | 'other';

export const KIND_LABEL: Record<CharKind, string> = {
  hiragana: 'ひらがな',
  katakana: 'カタカナ',
  kanji: '漢字',
  alpha: '英字',
  digit: '数字',
  punct: '記号・句読点',
  other: 'その他（絵文字など）',
};

export const KIND_ORDER: CharKind[] = ['hiragana', 'katakana', 'kanji', 'alpha', 'digit', 'punct', 'other'];

export function charKind(g: string): CharKind | null {
  if (/^[\s　]$/.test(g)) return null;
  if (/^[ぁ-ゟ]$/.test(g)) return 'hiragana';
  if (/^[゠-ヿㇰ-ㇿｦ-ﾟ]$/.test(g) || g === 'ー') return 'katakana';
  if (/^[\p{Script=Han}々〆〇ヶ]$/u.test(g)) return 'kanji';
  if (/^[A-Za-zＡ-Ｚａ-ｚ]$/.test(g)) return 'alpha';
  if (/^[0-9０-９]$/.test(g)) return 'digit';
  if (/^[\p{P}\p{S}]$/u.test(g) && !/\p{Extended_Pictographic}/u.test(g)) return 'punct';
  return 'other';
}

export type KindBreakdown = { counts: Record<CharKind, number>; total: number; kanjiRate: number };

/** 文字種ごとの数（空白・改行は数えない）と漢字率 */
export function kindBreakdown(text: string): KindBreakdown {
  const counts = Object.fromEntries(KIND_ORDER.map((k) => [k, 0])) as Record<CharKind, number>;
  let total = 0;
  for (const g of graphemes(normalizeNewlines(text))) {
    if (g === '\n') continue;
    const k = charKind(g);
    if (!k) continue;
    counts[k]++;
    total++;
  }
  return { counts, total, kanjiRate: total ? counts.kanji / total : 0 };
}

/** 漢字率の目安（一般向けの文章は 20〜30% が読みやすいと言われる） */
export function kanjiAdvice(rate: number, total: number): string {
  if (total < 50) return '漢字率は 50 字以上で目安を表示します。';
  const p = Math.round(rate * 100);
  if (rate < 0.2) return `漢字率 ${p}%：やわらかい印象です。ひらがなが続いて読みにくい所がないか確認しましょう。`;
  if (rate <= 0.35) return `漢字率 ${p}%：読みやすいバランスです（目安 20〜35%）。`;
  return `漢字率 ${p}%：かたい印象です。「事→こと」「出来る→できる」などをひらがなにすると読みやすくなります。`;
}

/** ランキングから外す語（助詞・助動詞・形式名詞など） */
const STOP = new Set([
  'する', 'した', 'して', 'します', 'しました', 'される', 'され', 'ある', 'あり', 'あります', 'いる', 'いた', 'います', 'いました', 'なる', 'なり', 'なっ',
  'こと', 'もの', 'よう', 'ため', 'ところ', 'とき', 'これ', 'それ', 'あれ', 'どれ', 'この', 'その', 'あの', 'どの', 'ここ', 'そこ', 'ます', 'です', 'でし',
  'ませ', 'ない', 'なく', 'から', 'まで', 'より', 'など', 'について', 'として', 'という', 'といった', 'けど', 'けれど', 'しかし', 'また', 'そして', 'ので',
  'のに', 'でも', 'だけ', 'ほど', 'くらい', 'ぐらい', 'でき', 'できる', 'でした', 'ました', 'でしょう', 'ください', 'おり', 'おります', 'いう',
  'the', 'and', 'for', 'are', 'was', 'with', 'that', 'this', 'you', 'not', 'but', 'have', 'from', 'they', 'his', 'her', 'its', 'our', 'can',
]);

export type WordCount = { word: string; count: number };

/**
 * よく使う語のランキング。Intl.Segmenter の単語分割を使う。
 * 2 字以上の語に限り、ひらがなだけの短い語（助詞など）・数字だけの語・よくある機能語は除く。
 */
export function wordRanking(text: string, limit = 20): WordCount[] {
  const seg = getWordSeg();
  const map = new Map<string, number>();
  const tokens: string[] = seg ? [...seg.segment(text)].filter((s) => s.isWordLike).map((s) => s.segment) : (text.match(/[^\s、。,.!?！？「」]+/g) ?? []);
  for (const raw of tokens) {
    const w = /^[A-Za-z]+$/.test(raw) ? raw.toLowerCase() : raw;
    const len = Array.from(w).length;
    if (len < 2) continue;
    if (/^[0-9０-９.,]+$/.test(w)) continue;
    if (/^[ぁ-ゟ]+$/.test(w) && len <= 3) continue;
    if (STOP.has(w)) continue;
    map.set(w, (map.get(w) ?? 0) + 1);
  }
  // Map は挿入順なので、同数なら先に出てきた語が上
  return [...map.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** 語の出現位置（ランキングから本文の該当箇所を探す用） */
export function findAll(text: string, word: string): Array<{ start: number; end: number }> {
  if (!word) return [];
  const out: Array<{ start: number; end: number }> = [];
  const hay = /^[a-z]+$/.test(word) ? text.toLowerCase() : text;
  let i = hay.indexOf(word);
  while (i >= 0) {
    out.push({ start: i, end: i + word.length });
    i = hay.indexOf(word, i + word.length);
  }
  return out;
}
