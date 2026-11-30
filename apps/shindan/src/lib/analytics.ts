export type AnalyticsProps = Record<string, string | number | boolean>;
export type AnalyticsAdapter = (name: string, props: AnalyticsProps) => void;

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

let adapter: AnalyticsAdapter | null = null;

/** 送信先を差し替える（GA4・Plausible など）。null で解除。既定では外部送信なし。 */
export function setAnalyticsAdapter(fn: AnalyticsAdapter | null): void {
  adapter = fn;
}

/** イベントを dataLayer に積み、アダプタがあれば呼ぶ。例外は画面側に伝播させない。 */
export function track(name: string, props: AnalyticsProps = {}): void {
  try {
    if (typeof window !== 'undefined') {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: name, ...props });
    }
    if (import.meta.env.DEV && import.meta.env.MODE !== 'test') console.debug('[track]', name, props);
  } catch {
    /* noop */
  }
  if (adapter) {
    try {
      adapter(name, props);
    } catch {
      /* アダプタの失敗は無視 */
    }
  }
}
