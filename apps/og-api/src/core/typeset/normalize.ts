/**
 * 入力文字列の正規化。
 * NFC・制御文字除去・絵文字除去・空白整理。改行（\n）は keepNewlines のときだけ残す。
 */

// 絵文字関連（Extended_Pictographic、国旗の地域指示子、肌色修飾、ZWJ、異体字セレクタ、キーキャップ）
const EMOJI_RE =
  /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|[\u{1F3FB}-\u{1F3FF}]|‍|[︀-️]|⃣|[\u{E0020}-\u{E007F}]/gu;

// 改行以外の制御文字（C0/C1、ゼロ幅系、BOM、方向制御）
const CONTROL_RE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F​‌‎‏‪-‮⁠-⁤﻿]/g;

// 字形が無いことが多い文字の置き換え（豆腐を出さないため）
const REPLACE: Array<[RegExp, string]> = [
  [/―/g, '—'], // HORIZONTAL BAR → EM DASH
];

export interface NormalizeOptions {
  keepNewlines?: boolean;
}

export function normalizeText(input: string, opts: NormalizeOptions = {}): string {
  let s = input.normalize('NFC');
  // "\\n"（バックスラッシュ + n）も明示改行として扱う
  s = s.replace(/\r\n?/g, '\n').replace(/\\n/g, '\n');
  s = s.replace(CONTROL_RE, '');
  s = s.replace(EMOJI_RE, '');
  for (const [re, to] of REPLACE) s = s.replace(re, to);
  // 空白（全角スペース含む）を 1 つに
  s = s.replace(/[ \t 　 - ]+/g, ' ');
  if (opts.keepNewlines) {
    s = s
      .split('\n')
      .map((l) => l.trim())
      .join('\n')
      .replace(/\n{2,}/g, '\n');
  } else {
    s = s.replace(/\n+/g, ' ').replace(/ {2,}/g, ' ');
  }
  return s.trim();
}

const segmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' });

/** 書記素単位に分割する */
export function graphemes(s: string): string[] {
  const out: string[] = [];
  for (const seg of segmenter.segment(s)) out.push(seg.segment);
  return out;
}

/** 書記素単位の文字数 */
export function graphemeLength(s: string): number {
  let n = 0;
  for (const _ of segmenter.segment(s)) n++;
  return n;
}
