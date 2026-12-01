import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { State, NoshiState } from './lib/storage.ts';
import type { OkaeshiRow } from './lib/okaeshi.ts';
import type { KirokuEntry } from './lib/kiroku.ts';
import type { Tab } from './tabs.ts';

export type AppCtx = {
  st: State;
  set: (p: Partial<State>) => void;
  ns: NoshiState;
  setNs: (p: Partial<NoshiState>) => void;
  rows: OkaeshiRow[];
  setRows: (r: OkaeshiRow[]) => void;
  kiroku: KirokuEntry[];
  setKiroku: (k: KirokuEntry[]) => void;
  notify: (msg: string) => void;
  /** タブを切り替え、必要なら要素にフォーカスを移す */
  go: (tab: Tab, focusId?: string) => void;
  /** 今日（YYYY-MM-DD） */
  today: string;
};

export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);
