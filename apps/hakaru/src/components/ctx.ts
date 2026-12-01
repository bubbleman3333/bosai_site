import type { FormatOpts } from '../core/format.ts';
import type { AppState, Fav, Settings, View } from '../core/state.ts';

export type Ctx = {
  state: AppState;
  patch: <K extends Exclude<keyof AppState, 'view'>>(k: K, v: Partial<AppState[K]>) => void;
  settings: Settings;
  setSettings: (s: Settings) => void;
  fmt: FormatOpts;
  favs: Fav[];
  toggleFav: (f: Fav) => void;
  toast: (s: string) => void;
  go: (v: View) => void;
  copyUrl: () => void;
};
