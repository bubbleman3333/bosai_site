import { browser } from 'wxt/browser';
import { PRO_WAITLIST_URL, type WaitlistSource } from '../core/config';

export function optionsUrl(hash = '', source?: WaitlistSource): string {
  const q = source ? `?source=${source}` : '';
  return browser.runtime.getURL(`/options.html${q}${hash}` as '/options.html');
}

/** 設定画面の事前登録セクションを開く */
export async function openUpgrade(source: WaitlistSource): Promise<void> {
  if (location.pathname.endsWith('/options.html')) {
    history.replaceState(null, '', `?source=${source}#pro`);
    document.getElementById('pro')?.scrollIntoView({ behavior: 'smooth' });
    window.dispatchEvent(new CustomEvent('tedori:source', { detail: source }));
    return;
  }
  await browser.tabs.create({ url: optionsUrl('#pro', source) });
}

export async function openOptions(): Promise<void> {
  await browser.tabs.create({ url: optionsUrl() });
}

export async function openWaitlistUrl(): Promise<void> {
  if (PRO_WAITLIST_URL) await browser.tabs.create({ url: PRO_WAITLIST_URL });
}
