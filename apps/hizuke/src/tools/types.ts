import type { FunctionComponent } from 'preact';
import type { ToolId } from '../meta.ts';
import type { Settings } from '../lib/storage.ts';

export type Params = Record<string, string>;

export type ToolProps = {
  p: Params;
  set: (patch: Params) => void;
  today: number;
  settings: Settings;
  base: string;
};

export type ToolDef = {
  id: ToolId;
  /** URL に条件が無いときの初期値 */
  defaults: (today: number, init?: Params) => Params;
  View: FunctionComponent<ToolProps>;
};

export const num = (v: string | undefined, def = 0) => {
  const n = Number(v);
  return v !== undefined && v.trim() !== '' && Number.isFinite(n) ? n : def;
};
