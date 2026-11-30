import { createApp } from '../src/app';
import { MemoryKV } from '../src/core/store/kv';
import { LRU } from '../src/core/store/lru';
import { withOverrides, type Plan, type PlanId } from '../src/core/store/plans';
import { seedKeys, SEED_KEYS } from '../src/data/seed-keys';
import { loadFonts } from '../src/node/fonts';
import { resvgRasterizer } from '../src/node/rasterizer';
import { nodeAssets } from '../src/node/static';
import { kinsoku } from '../src/core/typeset';

export const fonts = loadFonts();
export const FREE_KEY = SEED_KEYS[0].key;
export const HOBBY_KEY = SEED_KEYS[1].key;
export const PRO_KEY = SEED_KEYS[2].key;

const UNLIMITED = { perMinute: 1_000_000 };

/** テスト用アプリ。既定では分間レートを事実上無制限にする */
export async function makeApp(opts: { now?: () => number; plans?: Partial<Record<PlanId, Partial<Plan>>> } = {}) {
  let t = Date.UTC(2026, 10, 15, 12, 0, 0);
  const now = opts.now ?? (() => t);
  const kv = new MemoryKV(now);
  await seedKeys(kv);
  const plans = withOverrides({
    demo: UNLIMITED,
    free: UNLIMITED,
    hobby: UNLIMITED,
    pro: UNLIMITED,
    business: UNLIMITED,
    ...opts.plans,
  });
  const app = createApp({ kv, fonts, rasterizer: resvgRasterizer, assets: nodeAssets, now, plans, lru: new LRU() });
  return {
    app,
    kv,
    setTime: (ms: number) => {
      t = ms;
    },
    get: (path: string, init?: RequestInit) => app.request(path, init),
  };
}

export function q(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}

/** PNG シグネチャと IHDR の幅高 */
export function pngInfo(buf: ArrayBuffer): { ok: boolean; width: number; height: number } {
  const b = new Uint8Array(buf);
  const ok = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const dv = new DataView(buf);
  return { ok, width: dv.getUint32(16), height: dv.getUint32(20) };
}

/** 禁則違反の一覧（行頭禁則で始まる行・行末禁則で終わる行） */
export function kinsokuViolations(lines: string[]): string[] {
  const out: string[] = [];
  lines.forEach((l, i) => {
    const gs = [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(l)].map((s) => s.segment);
    if (i > 0 && kinsoku.isLineStartForbidden(gs[0])) out.push(`行頭: ${l}`);
    // 最終行の末尾は入力の末尾なので対象外
    if (i < lines.length - 1 && kinsoku.isLineEndForbidden(gs[gs.length - 1])) out.push(`行末: ${l}`);
  });
  return out;
}
