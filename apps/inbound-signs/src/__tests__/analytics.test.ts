import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyticsAttrs, analyticsSrc, initAnalytics, track } from '../lib/analytics';

function fakeDoc() {
  const appended: { src: string; defer: boolean; attrs: Record<string, string> }[] = [];
  return {
    appended,
    head: { appendChild: (el: unknown) => appended.push(el as never) },
    querySelector: () => (appended.length ? ({} as Element) : null),
    createElement: () => {
      const el = { src: '', defer: false, attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; } };
      return el as unknown as HTMLScriptElement;
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('analytics', () => {
  const env = { VITE_ANALYTICS_SRC: 'https://plausible.io/js/script.js', VITE_ANALYTICS_ATTRS: '{"data-domain":"signs.example.com","onload":"alert(1)","data-x":1}' };

  it('未設定なら script を足さない', () => {
    const d = fakeDoc();
    expect(initAnalytics({}, false, d as never)).toBe(false);
    expect(d.appended).toHaveLength(0);
  });

  it('閲覧ルートでは設定があっても足さない', () => {
    const d = fakeDoc();
    expect(initAnalytics(env, true, d as never)).toBe(false);
    expect(d.appended).toHaveLength(0);
  });

  it('作成画面では defer の script を 1 回だけ足し、安全な属性だけ付ける', () => {
    const d = fakeDoc();
    expect(initAnalytics(env, false, d as never)).toBe(true);
    expect(initAnalytics(env, false, d as never)).toBe(true);
    expect(d.appended).toHaveLength(1);
    expect(d.appended[0]).toMatchObject({ src: 'https://plausible.io/js/script.js', defer: true });
    expect(d.appended[0].attrs).toEqual({ 'data-analytics': '', 'data-domain': 'signs.example.com', 'data-x': '1' });
  });

  it('http・不正な URL・壊れた属性 JSON', () => {
    expect(analyticsSrc({ VITE_ANALYTICS_SRC: 'http://x/a.js' })).toBeNull();
    expect(analyticsSrc({ VITE_ANALYTICS_SRC: 'nope' })).toBeNull();
    expect(analyticsAttrs({ VITE_ANALYTICS_ATTRS: '{bad' })).toEqual({});
    expect(analyticsAttrs({ VITE_ANALYTICS_ATTRS: '[1]' })).toEqual({});
    expect(analyticsAttrs({})).toEqual({});
  });

  it('track は window.plausible がなくても例外を投げない。あれば呼ぶ', () => {
    expect(() => track('preregister_open', { plan: 'light' })).not.toThrow();
    const calls: unknown[] = [];
    vi.stubGlobal('plausible', (...a: unknown[]) => calls.push(a));
    track('preregister_form_click', { plan: 'standard' });
    track('preregister_open');
    expect(calls).toEqual([['preregister_form_click', { props: { plan: 'standard' } }], ['preregister_open', undefined]]);
    vi.stubGlobal('plausible', () => {
      throw new Error('x');
    });
    expect(() => track('preregister_open')).not.toThrow();
  });
});
