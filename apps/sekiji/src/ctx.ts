import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { SekijiEvent } from './lib/types.ts';
import type { PrintKind, Tab } from './tabs.ts';

export type AppCtx = {
  ev: SekijiEvent;
  /**
   * イベントを変える。key を渡すと、同じ key の続けての変更（文字の入力など）は 1 回の「元に戻す」にまとめる
   */
  update: (fn: (e: SekijiEvent) => SekijiEvent, key?: string) => void;
  notify: (msg: string) => void;
  go: (tab: Tab, focusId?: string) => void;
  printKind: PrintKind;
  setPrintKind: (k: PrintKind) => void;
  /** 席の配置で選んでいる招待客 */
  picked: string;
  setPicked: (id: string) => void;
};

export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);
