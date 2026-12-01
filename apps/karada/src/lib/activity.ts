/**
 * 運動の消費カロリー（METs 法）と歩数の換算。純粋関数。
 * エネルギー消費量（kcal）≒ 1.05 × METs × 時間(h) × 体重(kg)
 * （「健康づくりのための運動指針 2006」などで使われる簡易式）。
 * 安静時の分を除いた「正味」は（METs − 1）で計算する。
 */
import { isNum } from './body.ts';

export function exerciseKcal(mets: number, minutes: number, weightKg: number): number {
  return 1.05 * mets * (minutes / 60) * weightKg;
}

export function exerciseNetKcal(mets: number, minutes: number, weightKg: number): number {
  return 1.05 * Math.max(0, mets - 1) * (minutes / 60) * weightKg;
}

/** METs × 時間（エクササイズ = メッツ・時） */
export const metsHours = (mets: number, minutes: number) => mets * (minutes / 60);

/** ある kcal を消費するのに必要な時間（分） */
export function minutesFor(kcal: number, mets: number, weightKg: number): number {
  return (kcal / (1.05 * mets * weightKg)) * 60;
}

/** 歩幅の目安（cm）: 身長 × 0.45（ふつうの歩き）。速歩きは × 0.5 程度とされる（目安） */
export const strideCm = (heightCm: number, fast = false) => heightCm * (fast ? 0.5 : 0.45);

export type WalkPace = { id: string; label: string; kmh: number; mets: number };
export const PACES: WalkPace[] = [
  { id: 'slow', label: 'ゆっくり（時速 3.2 km）', kmh: 3.2, mets: 2.8 },
  { id: 'normal', label: 'ふつう（時速 4.0 km）', kmh: 4.0, mets: 3.0 },
  { id: 'brisk', label: 'やや速め（時速 4.8 km）', kmh: 4.8, mets: 3.5 },
  { id: 'fast', label: '速歩き（時速 5.6 km）', kmh: 5.6, mets: 4.3 },
];

export type StepsResult = { distanceKm: number; minutes: number; kcal: number; netKcal: number; strideCm: number };

/** 歩数から距離・時間・消費カロリーを出す */
export function stepsToKcal(steps: number, heightCm: number, weightKg: number, pace: WalkPace, strideOverrideCm?: number): StepsResult | null {
  if (![steps, heightCm, weightKg].every(isNum) || steps <= 0) return null;
  const s = isNum(strideOverrideCm) && strideOverrideCm > 0 ? strideOverrideCm : strideCm(heightCm, pace.kmh >= 5.6);
  const distanceKm = (steps * s) / 100000;
  const minutes = (distanceKm / pace.kmh) * 60;
  return { distanceKm, minutes, kcal: exerciseKcal(pace.mets, minutes, weightKg), netKcal: exerciseNetKcal(pace.mets, minutes, weightKg), strideCm: s };
}

/** 距離（km）から歩数 */
export function distanceToSteps(km: number, stride: number): number {
  return Math.round((km * 100000) / stride);
}
