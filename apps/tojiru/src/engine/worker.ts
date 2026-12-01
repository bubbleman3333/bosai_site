/// <reference lib="webworker" />
import { build, forget, inspect } from './build.ts';

type Msg = { rid: number; type: 'inspect' | 'build' | 'forget'; [k: string]: unknown };

self.onmessage = async (e: MessageEvent<Msg>) => {
  const { rid, type } = e.data;
  try {
    if (type === 'inspect') {
      const r = await inspect(e.data.source as never);
      self.postMessage({ rid, ok: true, result: r });
    } else if (type === 'forget') {
      forget(e.data.id as string);
      self.postMessage({ rid, ok: true, result: null });
    } else if (type === 'build') {
      const r = await build(e.data.job as never, (p) => self.postMessage({ rid, progress: p }));
      self.postMessage({ rid, ok: true, result: r }, { transfer: r.parts.map((p) => p.bytes.buffer as ArrayBuffer) });
    }
  } catch (err) {
    self.postMessage({ rid, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
