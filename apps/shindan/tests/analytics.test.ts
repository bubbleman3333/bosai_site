import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAnalyticsAdapter, track } from '../src/lib/analytics';

afterEach(() => {
  setAnalyticsAdapter(null);
  window.dataLayer = [];
});

describe('track', () => {
  it('dataLayer に積む', () => {
    window.dataLayer = [];
    track('quiz_answer', { q: 1, el: 'go' });
    expect(window.dataLayer).toEqual([{ event: 'quiz_answer', q: 1, el: 'go' }]);
  });

  it('dataLayer が無くても作る', () => {
    delete window.dataLayer;
    track('view_top');
    expect(window.dataLayer).toEqual([{ event: 'view_top' }]);
  });

  it('アダプタを差し替えると呼ばれる', () => {
    const fn = vi.fn();
    setAnalyticsAdapter(fn);
    track('share_click', { to: 'x', type: 'go-say' });
    expect(fn).toHaveBeenCalledWith('share_click', { to: 'x', type: 'go-say' });
  });

  it('アダプタが例外を投げても伝播しない', () => {
    setAnalyticsAdapter(() => {
      throw new Error('boom');
    });
    expect(() => track('retry')).not.toThrow();
    expect(window.dataLayer?.at(-1)).toEqual({ event: 'retry' });
  });
});
