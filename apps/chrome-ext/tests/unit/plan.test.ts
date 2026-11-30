import { describe, expect, it } from 'vitest';
import { canUse, customPresetLimit, historyLimit, isPro } from '../../src/core/plan';

describe('plan', () => {
  it('locks pro features on free', () => {
    for (const f of ['compare', 'reverse', 'csv', 'unlimitedHistory', 'unlimitedPresets'] as const) {
      expect(canUse(f, 'free')).toBe(false);
      expect(canUse(f, 'pro')).toBe(true);
    }
  });
  it('returns limits', () => {
    expect(historyLimit('free')).toBe(10);
    expect(historyLimit('pro')).toBe(Infinity);
    expect(customPresetLimit('free')).toBe(3);
    expect(customPresetLimit('pro')).toBe(Infinity);
    expect(isPro(undefined)).toBe(false);
  });
});
