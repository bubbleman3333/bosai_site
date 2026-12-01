import { browser } from 'wxt/browser';
import { createStore, KEYS } from './store';

export const store = createStore(browser.storage.local, browser.storage.session);

/** settings / history / waitlist の変更を購読（別画面での変更を反映する） */
export function onStoreChange(cb: (keys: string[]) => void): () => void {
  const listener = (changes: Record<string, unknown>, area: string) => {
    if (area !== 'local') return;
    const keys = Object.keys(changes).filter((k) =>
      [KEYS.settings, KEYS.history, KEYS.waitlist].includes(k as never),
    );
    if (keys.length) cb(keys);
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
