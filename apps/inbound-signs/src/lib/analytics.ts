// 計測タグの差し込み口（C6）。既定は計測なし（外部通信なし）。
// 閲覧ページ（#m=）では読み込まない。フラグメントにメニュー内容が入っているため。
// 送るイベントは preregister_open と preregister_form_click の 2 つだけで、入力内容は送らない。

export type AnalyticsEvent = 'preregister_open' | 'preregister_form_click';

interface Env {
  VITE_ANALYTICS_SRC?: string;
  VITE_ANALYTICS_ATTRS?: string;
}

/** 付けてよい属性（data-* と defer/async/crossorigin/referrerpolicy）。on* などのイベント属性は付けない */
const SAFE_ATTR = /^(data-[a-z0-9-]+|crossorigin|referrerpolicy)$/;

export function analyticsSrc(env: Env): string | null {
  try {
    const u = new URL(env.VITE_ANALYTICS_SRC ?? '');
    return u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

export function analyticsAttrs(env: Env): Record<string, string> {
  try {
    const o = JSON.parse(env.VITE_ANALYTICS_ATTRS || '{}');
    if (typeof o !== 'object' || o === null || Array.isArray(o)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(o)) {
      const key = k.toLowerCase();
      if (SAFE_ATTR.test(key) && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')) out[key] = String(v);
    }
    return out;
  } catch {
    return {};
  }
}

/** 計測スクリプトを足したら true。閲覧ルート・未設定なら何もしない */
export function initAnalytics(env: Env, isViewer: boolean, doc: Pick<Document, 'createElement' | 'head' | 'querySelector'> = document): boolean {
  const src = analyticsSrc(env);
  if (!src || isViewer) return false;
  if (doc.querySelector('script[data-analytics]')) return true;
  const s = doc.createElement('script');
  s.defer = true;
  s.src = src;
  s.setAttribute('data-analytics', '');
  for (const [k, v] of Object.entries(analyticsAttrs(env))) s.setAttribute(k, v);
  doc.head.appendChild(s);
  return true;
}

/** Plausible 互換の track。計測が読み込まれていなければ何もしない（例外も投げない） */
export function track(name: AnalyticsEvent, props?: Record<string, string>): void {
  try {
    const w = globalThis as unknown as { plausible?: (n: string, o?: { props?: Record<string, string> }) => void };
    w.plausible?.(name, props ? { props } : undefined);
  } catch {
    /* 計測の失敗で画面を止めない */
  }
}
