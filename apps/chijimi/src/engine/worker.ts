/// <reference lib="webworker" />
/** Web Worker: 画像のデコード・変換を画面の外で行う（画面が固まらない） */
import { Core } from './core.ts';
import { offscreenEnv } from './pipeline.ts';

const core = new Core(offscreenEnv);

type Req =
  | { rid: number; type: 'caps' }
  | { rid: number; type: 'probe'; id: string; file: Blob }
  | { rid: number; type: 'process'; id: string; file: Blob; job: Parameters<Core['process']>[2] }
  | { rid: number; type: 'forget'; id: string };

self.onmessage = async (e: MessageEvent<Req>) => {
  const m = e.data;
  try {
    let result: unknown = null;
    if (m.type === 'caps') result = await core.supported();
    else if (m.type === 'probe') result = await core.probe(m.id, m.file);
    else if (m.type === 'process') result = await core.process(m.id, m.file, m.job);
    else if (m.type === 'forget') core.forget(m.id);
    (self as unknown as Worker).postMessage({ rid: m.rid, ok: true, result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ rid: m.rid, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
