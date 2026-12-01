import type { SiteConfig } from '../data/site';
import { setAnalyticsAdapter, type AnalyticsAdapter } from './analytics';

/**
 * 計測・広告タグの差しこみ口。環境変数（SiteConfig）があるときだけ外部スクリプトを読みこむ。
 * 読みこみ失敗・広告ブロックで例外が出ても画面は動く。
 */
type Win = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  plausible?: ((name: string, opts?: { props?: Record<string, unknown> }) => void) & { q?: unknown[] };
  adsbygoogle?: unknown[];
};

/** 同じ src のスクリプトは 1 回だけ入れる */
export function injectScript(doc: Document, src: string, attrs: Record<string, string> = {}): HTMLScriptElement {
  const found = Array.from(doc.querySelectorAll('script')).find((s) => s.getAttribute('src') === src);
  if (found) return found;
  const s = doc.createElement('script');
  s.async = true;
  s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  s.onerror = () => {
    /* 広告ブロック等で失敗しても無視 */
  };
  doc.head.appendChild(s);
  return s;
}

export function gaScriptUrl(id: string) {
  return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
}
export const PLAUSIBLE_SRC = 'https://plausible.io/js/script.manual.js';
export function adsenseScriptUrl(client: string) {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
}

export function setupGa4(id: string, doc: Document = document, win: Win = window as Win): AnalyticsAdapter {
  injectScript(doc, gaScriptUrl(id));
  win.dataLayer = win.dataLayer || [];
  // gtag は arguments をそのまま dataLayer に積む（公式の書き方）
  win.gtag =
    win.gtag ||
    function gtag() {
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer!.push(arguments);
    };
  win.gtag('js', new Date());
  win.gtag('config', id);
  return (name, props) => win.gtag?.('event', name, props);
}

export function setupPlausible(domain: string, doc: Document = document, win: Win = window as Win): AnalyticsAdapter {
  injectScript(doc, PLAUSIBLE_SRC, { 'data-domain': domain, defer: '' });
  if (!win.plausible) {
    const q: unknown[] = [];
    const fn = ((...args: unknown[]) => q.push(args)) as NonNullable<Win['plausible']>;
    fn.q = q;
    win.plausible = fn;
  }
  // 手動モードなのでページビューも自分で送る
  win.plausible('pageview');
  return (name, props) => win.plausible?.(name, { props });
}

export function setupAdsense(client: string, doc: Document = document, win: Win = window as Win): void {
  injectScript(doc, adsenseScriptUrl(client), { crossorigin: 'anonymous' });
  win.adsbygoogle = win.adsbygoogle || [];
}

/** 環境変数に応じて読みこむ。何も設定が無ければ何もしない（外部送信なし） */
export function setupThirdParty(cfg: SiteConfig, doc: Document = document, win: Win = window as Win): void {
  const adapters: AnalyticsAdapter[] = [];
  try {
    if (cfg.gaId) adapters.push(setupGa4(cfg.gaId, doc, win));
    if (cfg.plausibleDomain) adapters.push(setupPlausible(cfg.plausibleDomain, doc, win));
    if (cfg.adsenseClient) setupAdsense(cfg.adsenseClient, doc, win);
  } catch {
    /* 失敗しても画面は動かす */
  }
  if (adapters.length) {
    setAnalyticsAdapter((name, props) => {
      for (const a of adapters) {
        try {
          a(name, props);
        } catch {
          /* noop */
        }
      }
    });
  }
}
