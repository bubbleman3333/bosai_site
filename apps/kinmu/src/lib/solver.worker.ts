/// <reference lib="webworker" />
// 自動作成を別スレッドで動かす（画面を止めない）
import { solve } from './solver.ts';
import type { Sheet } from './types.ts';

self.onmessage = (e: MessageEvent<{ sheet: Sheet; seed: number; id: number }>) => {
  const { sheet, seed, id } = e.data;
  const r = solve(sheet, { seed });
  (self as unknown as Worker).postMessage({ id, result: r });
};
