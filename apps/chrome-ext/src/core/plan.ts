import { FREE_HISTORY_LIMIT, FREE_PRESET_LIMIT } from './config';
import type { Plan } from './types';

export type Feature = 'compare' | 'reverse' | 'csv' | 'unlimitedHistory' | 'unlimitedPresets';

/** 課金導入時はこのファイルの判定だけを差し替える */
export function isPro(plan: Plan | undefined): boolean {
  return plan === 'pro';
}

export function canUse(feature: Feature, plan: Plan | undefined): boolean {
  switch (feature) {
    case 'compare':
    case 'reverse':
    case 'csv':
    case 'unlimitedHistory':
    case 'unlimitedPresets':
      return isPro(plan);
    default:
      return false;
  }
}

export function historyLimit(plan: Plan | undefined): number {
  return isPro(plan) ? Number.POSITIVE_INFINITY : FREE_HISTORY_LIMIT;
}

export function customPresetLimit(plan: Plan | undefined): number {
  return isPro(plan) ? Number.POSITIVE_INFINITY : FREE_PRESET_LIMIT;
}
