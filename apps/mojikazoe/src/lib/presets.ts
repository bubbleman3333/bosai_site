/**
 * SNS・媒体別の文字数上限と、その数え方。
 * 上限は 2026 年 12 月時点の各サービスの仕様・一般的な目安。サービス側の変更で変わることがある。
 */

import { graphemes, isHalfWidth, normalizeNewlines } from './count.ts';

/**
 * - chars: 見た目の文字数（改行も 1 文字）
 * - x: X（旧 Twitter）の重み付け。日本語などは 2、ラテン文字などは 1、URL は 23 として上限 280
 * - half: 半角 1・全角 2 で数える（Google 広告など）
 */
export type Unit = 'chars' | 'x' | 'half';

export type Preset = {
  id: string;
  group: string;
  label: string;
  limit: number;
  unit: Unit;
  /** 補足（表示用） */
  note?: string;
  /** 推奨の下限（ES など「9 割以上」が目安のもの） */
  min?: number;
};

export const PRESETS: Preset[] = [
  { id: 'x', group: 'SNS', label: 'X（旧Twitter）ポスト', limit: 280, unit: 'x', note: '全角 140 字・半角 280 字。URL は 1 つ 23（全角 11.5 字）として数えます。' },
  { id: 'threads', group: 'SNS', label: 'Threads 投稿', limit: 500, unit: 'chars' },
  { id: 'bluesky', group: 'SNS', label: 'Bluesky 投稿', limit: 300, unit: 'chars' },
  { id: 'instagram-caption', group: 'SNS', label: 'Instagram キャプション', limit: 2200, unit: 'chars', note: 'ハッシュタグは 30 個まで。フィードで見えるのは最初の 2 行ほど（約 125 字）です。' },
  { id: 'instagram-bio', group: 'SNS', label: 'Instagram プロフィール文', limit: 150, unit: 'chars' },
  { id: 'tiktok', group: 'SNS', label: 'TikTok キャプション', limit: 4000, unit: 'chars' },
  { id: 'youtube-title', group: '動画', label: 'YouTube タイトル', limit: 100, unit: 'chars', note: '検索結果やおすすめで見えるのは前半 30〜40 字ほどです。' },
  { id: 'youtube-desc', group: '動画', label: 'YouTube 説明欄', limit: 5000, unit: 'chars', note: '「もっと見る」を押さずに見えるのは冒頭 100 字ほどです。' },
  { id: 'seo-title', group: 'Web・広告', label: 'SEO タイトル（目安）', limit: 32, unit: 'chars', note: '検索結果で省略されにくい長さの目安（全角 30〜35 字）。' },
  { id: 'meta-desc', group: 'Web・広告', label: 'メタディスクリプション（目安）', limit: 120, unit: 'chars', note: 'PC の検索結果で表示されやすい長さの目安。スマホでは 50〜70 字ほどで省略されることがあります。', min: 80 },
  { id: 'gads-headline', group: 'Web・広告', label: 'Google 広告 見出し', limit: 30, unit: 'half', note: '半角 30 字（全角 15 字）まで。' },
  { id: 'gads-desc', group: 'Web・広告', label: 'Google 広告 説明文', limit: 90, unit: 'half', note: '半角 90 字（全角 45 字）まで。' },
  { id: 'es-200', group: 'ES・応募書類', label: 'ES 200 字', limit: 200, unit: 'chars', min: 180, note: '指定字数の 9 割以上を目安に。' },
  { id: 'es-300', group: 'ES・応募書類', label: 'ES 300 字', limit: 300, unit: 'chars', min: 270, note: '指定字数の 9 割以上を目安に。' },
  { id: 'es-400', group: 'ES・応募書類', label: 'ES 400 字', limit: 400, unit: 'chars', min: 360, note: '指定字数の 9 割以上を目安に。' },
  { id: 'es-600', group: 'ES・応募書類', label: 'ES 600 字', limit: 600, unit: 'chars', min: 540, note: '指定字数の 9 割以上を目安に。' },
  { id: 'es-800', group: 'ES・応募書類', label: 'ES 800 字', limit: 800, unit: 'chars', min: 720, note: '指定字数の 9 割以上を目安に。' },
];

export const PRESET_GROUPS = [...new Set(PRESETS.map((p) => p.group))];

export const findPreset = (id: string | undefined) => PRESETS.find((p) => p.id === id);

// ---- X の重み付け（twitter-text v3 相当） ------------------------------------

/** 重み 1（半角相当）で数える範囲。ほかは 2 */
const X_LIGHT: Array<[number, number]> = [
  [0x0000, 0x10ff],
  [0x2000, 0x200d],
  [0x2010, 0x201f],
  [0x2032, 0x2037],
];

const URL_RE = /https?:\/\/[^\s　「」『』（）()<>"']+/g;
const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

export const X_URL_WEIGHT = 23;

function xWeightOf(cp: number): number {
  for (const [a, b] of X_LIGHT) if (cp >= a && cp <= b) return 1;
  return 2;
}

/** X の重み付き文字数（上限 280）。改行は 1。絵文字は 1 文字 2。URL は長さに関係なく 23 */
export function xWeightedLength(input: string): number {
  const text = normalizeNewlines(input).normalize('NFC');
  let n = 0;
  let last = 0;
  const parts: string[] = [];
  for (const m of text.matchAll(URL_RE)) {
    parts.push(text.slice(last, m.index));
    n += X_URL_WEIGHT;
    last = m.index! + m[0].length;
  }
  parts.push(text.slice(last));
  for (const part of parts) {
    for (const g of graphemes(part)) {
      if (EMOJI_RE.test(g)) {
        n += 2;
        continue;
      }
      for (const ch of g) n += xWeightOf(ch.codePointAt(0)!);
    }
  }
  return n;
}

/** 半角 1・全角 2 で数える（改行は数えない） */
export function halfUnitLength(input: string): number {
  let n = 0;
  for (const g of graphemes(normalizeNewlines(input))) {
    if (g === '\n') continue;
    n += isHalfWidth(g) ? 1 : 2;
  }
  return n;
}

export function measure(text: string, unit: Unit): number {
  if (unit === 'x') return xWeightedLength(text);
  if (unit === 'half') return halfUnitLength(text);
  return graphemes(normalizeNewlines(text)).length;
}

export type PresetResult = {
  preset: Preset;
  used: number;
  remaining: number;
  over: boolean;
  /** 下限（推奨）に届いていない */
  under: boolean;
  ratio: number;
  /** 表示用の「使った量／上限」 */
  usedLabel: string;
  remainingLabel: string;
};

/** X と半角単位のものは「全角換算」でも表示する */
function unitLabel(n: number, unit: Unit): string {
  if (unit === 'chars') return `${n.toLocaleString('ja-JP')} 字`;
  const full = n / 2;
  const fullStr = Number.isInteger(full) ? full.toLocaleString('ja-JP') : full.toFixed(1);
  return `${n.toLocaleString('ja-JP')}（全角換算 ${fullStr} 字）`;
}

export function evaluatePreset(text: string, preset: Preset): PresetResult {
  const used = measure(text, preset.unit);
  const remaining = preset.limit - used;
  return {
    preset,
    used,
    remaining,
    over: remaining < 0,
    under: preset.min !== undefined && used > 0 && used < preset.min,
    ratio: preset.limit ? used / preset.limit : 0,
    usedLabel: unitLabel(used, preset.unit),
    remainingLabel: unitLabel(Math.abs(remaining), preset.unit),
  };
}

/** ハッシュタグの数（Instagram の上限チェック用） */
export function countHashtags(text: string): number {
  return (text.match(/(?:^|[\s　])[#＃][^\s　#＃]+/g) ?? []).length;
}
