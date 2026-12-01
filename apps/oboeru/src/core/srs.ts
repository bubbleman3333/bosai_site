/**
 * 間隔反復（SM-2 系の独自実装）。4 段階の自己評価で、次に復習する日と易しさ係数を決める。
 *
 * - 新しいカード: もう一度 → 今日もう一度（0 日）、難しい → 1 日、普通 → 1 日、簡単 → 4 日
 * - 2 回目（前回 1 日）: 難しい → 2 日、普通 → 3 日、簡単 → 6 日（係数をかける前の固定の足場）
 * - それ以降: 難しい → 前回 × 1.2、普通 → 前回 × 係数、簡単 → 前回 × 係数 × 1.3（いずれも前回より長く）
 * - もう一度: 忘れた回数 +1、続けて覚えていた回数を 0 に、間隔 0（今日もう一度）
 * - 係数: もう一度 −0.20、難しい −0.15、普通 ±0、簡単 +0.15（1.3〜3.0 におさめる）
 * - 間隔の上限は 3650 日（10 年）
 */
import { addDays } from './date.ts';
import type { Card, Rating, Srs } from './types.ts';

export const EASE_START = 2.5;
export const EASE_MIN = 1.3;
export const EASE_MAX = 3.0;
export const MAX_INTERVAL = 3650;

const EASE_DELTA: Record<Rating, number> = { 1: -0.2, 2: -0.15, 3: 0, 4: 0.15 };

export const newSrs = (): Srs => ({ due: '', interval: 0, ease: EASE_START, reps: 0, lapses: 0, last: '' });

export const isNew = (s: Srs) => s.due === '' && s.reps === 0 && s.lapses === 0 && s.last === '';

const clampEase = (e: number) => Math.round(Math.min(EASE_MAX, Math.max(EASE_MIN, e)) * 100) / 100;

/** 評価したときの次の間隔（日） */
export function nextInterval(s: Srs, r: Rating): number {
  if (r === 1) return 0;
  const ease = clampEase(s.ease + EASE_DELTA[r]);
  const prev = s.interval;
  let d: number;
  if (s.reps === 0) {
    // 新しいカード・忘れたあとの最初
    d = r === 4 ? 4 : 1;
  } else if (s.reps === 1 || prev <= 1) {
    d = r === 2 ? 2 : r === 3 ? 3 : 6;
  } else if (r === 2) {
    d = Math.max(prev + 1, Math.round(prev * 1.2));
  } else if (r === 3) {
    d = Math.max(prev + 1, Math.round(prev * ease));
  } else {
    d = Math.max(prev + 2, Math.round(prev * ease * 1.3));
  }
  return Math.min(MAX_INTERVAL, d);
}

/** 評価を反映した新しい状態 */
export function review(s: Srs, r: Rating, today: string): Srs {
  const interval = nextInterval(s, r);
  const ease = clampEase(s.ease + EASE_DELTA[r]);
  if (r === 1) {
    // はじめて見て「もう一度」は忘れた回数に入れない
    const wasLearned = s.reps > 0;
    return { due: today, interval: 0, ease, reps: 0, lapses: s.lapses + (wasLearned ? 1 : 0), last: today };
  }
  return { due: addDays(today, interval), interval, ease, reps: s.reps + 1, lapses: s.lapses, last: today };
}

/** ボタンに出す、評価ごとの次の間隔 */
export function previews(s: Srs): Record<Rating, number> {
  return { 1: nextInterval(s, 1), 2: nextInterval(s, 2), 3: nextInterval(s, 3), 4: nextInterval(s, 4) };
}

export type Level = 'new' | 'learning' | 'young' | 'mature';
export const LEVEL_LABEL: Record<Level, string> = { new: '未学習', learning: '覚えはじめ', young: '定着中', mature: '定着' };

/** 習熟度: 未学習・覚えはじめ（7 日未満）・定着中（21 日未満）・定着（21 日以上） */
export function level(s: Srs): Level {
  if (isNew(s)) return 'new';
  if (s.interval < 7) return 'learning';
  if (s.interval < 21) return 'young';
  return 'mature';
}

/** 今日が復習日（または過ぎている） */
export const isDue = (c: Card, today: string) => !isNew(c.srs) && c.srs.due !== '' && c.srs.due <= today;
