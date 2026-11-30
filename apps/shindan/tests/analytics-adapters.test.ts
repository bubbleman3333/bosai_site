import { afterEach, describe, expect, it } from 'vitest';
import { adsenseScriptUrl, gaScriptUrl, PLAUSIBLE_SRC, setupThirdParty } from '../src/lib/analytics-adapters';
import { setAnalyticsAdapter, track } from '../src/lib/analytics';
import { siteConfigFrom } from '../src/data/site';

const scripts = () => Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src'));

afterEach(() => {
  document.head.innerHTML = '';
  setAnalyticsAdapter(null);
  const w = window as unknown as Record<string, unknown>;
  delete w.gtag;
  delete w.plausible;
  delete w.adsbygoogle;
  window.dataLayer = [];
});

describe('計測・広告タグの差しこみ口', () => {
  it('環境変数なしでは <script src> が増えない', () => {
    setupThirdParty(siteConfigFrom({}));
    expect(scripts()).toEqual([]);
  });

  it('GA4: 正しい URL のタグが 1 つだけ入り、track が gtag に届く', () => {
    const cfg = siteConfigFrom({ VITE_GA_ID: 'G-TEST123' });
    setupThirdParty(cfg);
    setupThirdParty(cfg);
    expect(scripts()).toEqual([gaScriptUrl('G-TEST123')]);
    expect(gaScriptUrl('G-TEST123')).toBe('https://www.googletagmanager.com/gtag/js?id=G-TEST123');
    track('quiz_complete', { type: 'go-say' });
    const last = window.dataLayer!.at(-1) as unknown as IArguments;
    expect(Array.from(last)).toEqual(['event', 'quiz_complete', { type: 'go-say' }]);
  });

  it('Plausible: data-domain つきで 1 つだけ、イベントはキューに入る', () => {
    setupThirdParty(siteConfigFrom({ VITE_PLAUSIBLE_DOMAIN: 'shindan.example.test' }));
    const s = document.querySelectorAll('script[src]');
    expect(s).toHaveLength(1);
    expect(s[0].getAttribute('src')).toBe(PLAUSIBLE_SRC);
    expect(s[0].getAttribute('data-domain')).toBe('shindan.example.test');
    track('share_click', { to: 'x' });
    const q = (window as unknown as { plausible: { q: unknown[][] } }).plausible.q;
    expect(q.at(-1)).toEqual(['share_click', { props: { to: 'x' } }]);
  });

  it('AdSense: client つきのタグが 1 つだけ', () => {
    setupThirdParty(siteConfigFrom({ VITE_ADSENSE_CLIENT: 'ca-pub-123' }));
    setupThirdParty(siteConfigFrom({ VITE_ADSENSE_CLIENT: 'ca-pub-123' }));
    expect(scripts()).toEqual([adsenseScriptUrl('ca-pub-123')]);
    expect(adsenseScriptUrl('ca-pub-123')).toBe('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-123');
  });

  it('アダプタが例外を投げても track は落ちない', () => {
    setupThirdParty(siteConfigFrom({ VITE_GA_ID: 'G-X' }));
    (window as unknown as { gtag: () => void }).gtag = () => {
      throw new Error('blocked');
    };
    expect(() => track('retry')).not.toThrow();
  });
});
