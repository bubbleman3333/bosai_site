/**
 * 画面側の窓口。Web Worker が使えればそちらで、使えなければメインスレッドで PDF を処理する。
 * どちらの場合も、ファイルはこの端末の外へは送らない。検証用: URL に ?engine=main でメインスレッド。
 */
import type { BuildJob, BuildResult, Inspect, Progress, Source } from './types.ts';

export type EngineKind = 'worker' | 'main';

export interface Engine {
  kind: EngineKind;
  inspect(source: Source): Promise<Inspect>;
  build(job: BuildJob, onProgress?: (p: Progress) => void): Promise<BuildResult>;
  forget(id: string): void;
}

class WorkerEngine implements Engine {
  kind: EngineKind = 'worker';
  private w: Worker;
  private rid = 0;
  private pending = new Map<number, { res: (v: never) => void; rej: (e: Error) => void; progress?: (p: Progress) => void }>();
  constructor() {
    this.w = this.spawn();
  }
  private spawn(): Worker {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ rid: number; ok?: boolean; result?: unknown; error?: string; progress?: Progress }>) => {
      const p = this.pending.get(e.data.rid);
      if (!p) return;
      if (e.data.progress) return p.progress?.(e.data.progress);
      this.pending.delete(e.data.rid);
      if (e.data.ok) p.res(e.data.result as never);
      else p.rej(new Error(e.data.error));
    };
    w.onerror = () => {
      // メモリ不足などで落ちたら、待っている処理を失敗にして作り直す（元のファイルは画面側にあるので読み直せる）
      for (const p of this.pending.values()) p.rej(new Error('WORKER_CRASHED'));
      this.pending.clear();
      w.terminate();
      this.w = this.spawn();
    };
    return w;
  }
  private call<T>(msg: Record<string, unknown>, progress?: (p: Progress) => void): Promise<T> {
    const rid = ++this.rid;
    return new Promise<T>((res, rej) => {
      this.pending.set(rid, { res: res as (v: never) => void, rej, progress });
      this.w.postMessage({ ...msg, rid });
    });
  }
  inspect(source: Source) {
    return this.call<Inspect>({ type: 'inspect', source });
  }
  build(job: BuildJob, onProgress?: (p: Progress) => void) {
    return this.call<BuildResult>({ type: 'build', job }, onProgress);
  }
  forget(id: string) {
    void this.call({ type: 'forget', id });
  }
}

class MainEngine implements Engine {
  kind: EngineKind = 'main';
  private mod = import('./build.ts');
  async inspect(source: Source) {
    return (await this.mod).inspect(source);
  }
  async build(job: BuildJob, onProgress?: (p: Progress) => void) {
    return (await this.mod).build(job, onProgress);
  }
  forget(id: string) {
    void this.mod.then((m) => m.forget(id));
  }
}

export function createEngine(): Engine {
  const forceMain = typeof location !== 'undefined' && new URLSearchParams(location.search).get('engine') === 'main';
  if (!forceMain && typeof Worker !== 'undefined') {
    try {
      return new WorkerEngine();
    } catch {
      /* 下へ */
    }
  }
  return new MainEngine();
}
