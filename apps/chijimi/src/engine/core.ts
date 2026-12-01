/**
 * デコード結果のキャッシュつきの処理窓口。Worker の中でも、メインスレッドでも使う。
 */
import type { Mime } from '../lib/format.ts';
import { decode, detectCaps, makePreview, processImage, type Decoded, type Env, type Job, type Output } from './pipeline.ts';

export type ProbeResult = { width: number; height: number; alpha: boolean; mime: string; preview: Blob; thumb: Blob };

/** デコードした画像を、画素数の合計が上限を超えない範囲で取っておく（設定を変えるたびにデコードし直さない） */
const BUDGET = 120_000_000;

export class Core {
  private cache = new Map<string, Decoded>();
  private caps: Promise<Mime[]> | null = null;
  constructor(private env: Env) {}

  supported(): Promise<Mime[]> {
    this.caps ??= detectCaps(this.env);
    return this.caps;
  }

  private async get(id: string, file: Blob): Promise<Decoded> {
    const hit = this.cache.get(id);
    if (hit) {
      this.cache.delete(id);
      this.cache.set(id, hit);
      return hit;
    }
    const d = await decode(this.env, file);
    this.cache.set(id, d);
    let total = 0;
    for (const v of this.cache.values()) total += v.width * v.height;
    for (const [k, v] of this.cache) {
      if (total <= BUDGET || k === id) break;
      total -= v.width * v.height;
      v.bitmap.close();
      this.cache.delete(k);
    }
    return d;
  }

  async probe(id: string, file: Blob): Promise<ProbeResult> {
    const d = await this.get(id, file);
    const [preview, thumb] = await Promise.all([makePreview(this.env, d, 1600), makePreview(this.env, d, 320)]);
    return { width: d.width, height: d.height, alpha: d.alpha, mime: d.mime, preview, thumb };
  }

  async process(id: string, file: Blob, job: Job): Promise<Output> {
    const d = await this.get(id, file);
    return processImage(this.env, d, job, await this.supported(), file);
  }

  forget(id: string) {
    const d = this.cache.get(id);
    if (d) d.bitmap.close();
    this.cache.delete(id);
  }
}
