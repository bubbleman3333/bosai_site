/**
 * 画面側の窓口。Web Worker + OffscreenCanvas が使えればそちらで、使えなければメインスレッドで処理する。
 * どちらの場合も、画像はこの端末の外へは送らない。
 * 検証用: URL に ?engine=main を付けるとメインスレッドで処理する。
 */
import type { Mime } from '../lib/format.ts';
import type { ProbeResult } from './core.ts';
import type { Job, Output } from './pipeline.ts';

export type EngineKind = 'worker' | 'main';

export interface Engine {
  kind: EngineKind;
  caps(): Promise<Mime[]>;
  probe(id: string, file: Blob): Promise<ProbeResult>;
  process(id: string, file: Blob, job: Job): Promise<Output>;
  forget(id: string): void;
}

class WorkerEngine implements Engine {
  kind: EngineKind = 'worker';
  private w: Worker;
  private rid = 0;
  private pending = new Map<number, { res: (v: never) => void; rej: (e: Error) => void }>();
  constructor() {
    this.w = this.spawn();
  }
  private spawn(): Worker {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ rid: number; ok: boolean; result?: unknown; error?: string }>) => {
      const p = this.pending.get(e.data.rid);
      if (!p) return;
      this.pending.delete(e.data.rid);
      if (e.data.ok) p.res(e.data.result as never);
      else p.rej(new Error(e.data.error));
    };
    w.onerror = () => {
      // メモリ不足などで Worker が落ちたら、待っている処理を失敗にして作り直す
      for (const p of this.pending.values()) p.rej(new Error('WORKER_CRASHED'));
      this.pending.clear();
      w.terminate();
      this.w = this.spawn();
    };
    return w;
  }
  private call<T>(msg: Record<string, unknown>): Promise<T> {
    const rid = ++this.rid;
    return new Promise<T>((res, rej) => {
      this.pending.set(rid, { res: res as (v: never) => void, rej });
      this.w.postMessage({ ...msg, rid });
    });
  }
  caps() {
    return this.call<Mime[]>({ type: 'caps' });
  }
  probe(id: string, file: Blob) {
    return this.call<ProbeResult>({ type: 'probe', id, file });
  }
  process(id: string, file: Blob, job: Job) {
    return this.call<Output>({ type: 'process', id, file, job });
  }
  forget(id: string) {
    void this.call({ type: 'forget', id });
  }
}

class MainEngine implements Engine {
  kind: EngineKind = 'main';
  private core = import('./core.ts').then(async (m) => new m.Core((await import('./pipeline.ts')).domEnv));
  async caps() {
    return (await this.core).supported();
  }
  async probe(id: string, file: Blob) {
    return (await this.core).probe(id, file);
  }
  async process(id: string, file: Blob, job: Job) {
    return (await this.core).process(id, file, job);
  }
  forget(id: string) {
    void this.core.then((c) => c.forget(id));
  }
}

export function canUseWorker(): boolean {
  return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined' && 'convertToBlob' in OffscreenCanvas.prototype;
}

/** 使える方法で処理窓口を作る。Worker が動かなければメインスレッドに切り替える */
export async function createEngine(force?: EngineKind): Promise<{ engine: Engine; caps: Mime[] }> {
  if (force !== 'main' && canUseWorker()) {
    try {
      const w = new WorkerEngine();
      const caps = await Promise.race([w.caps(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]);
      if (caps.includes('image/jpeg')) return { engine: w, caps };
    } catch {
      /* メインスレッドで代替 */
    }
  }
  const m = new MainEngine();
  return { engine: m, caps: await m.caps() };
}
