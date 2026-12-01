import { useCallback, useEffect, useState } from 'preact/hooks';
import { onStoreChange, store } from '../storage/browserStore';
import type { HistoryEntry, Settings, Waitlist } from '../core/types';

export interface AppData {
  settings: Settings;
  history: HistoryEntry[];
  waitlist: Waitlist | null;
}

/** 保存データの読み込みと、他画面での変更の購読 */
export function useAppData() {
  const [data, setData] = useState<AppData | null>(null);
  const reload = useCallback(async () => {
    const [settings, history, waitlist] = await Promise.all([
      store.loadSettings(),
      store.loadHistory(),
      store.loadWaitlist(),
    ]);
    setData({ settings, history, waitlist });
  }, []);
  useEffect(() => {
    void reload();
    return onStoreChange(() => void reload());
  }, [reload]);
  return { data, setData, reload };
}
