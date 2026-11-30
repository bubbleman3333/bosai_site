import { createApp } from '../src/app';
import type { Rasterizer } from '../src/core/rasterizer';
import { MemoryKV } from '../src/core/store/kv';
import { LRU } from '../src/core/store/lru';
import { withOverrides, type Plan, type PlanId } from '../src/core/store/plans';
import { seedKeys, SEED_KEYS } from '../src/data/seed-keys';
import { loadFonts } from '../src/node/fonts';
import { resvgRasterizer } from '../src/node/rasterizer';
import { createNodeAssets } from '../src/node/static';
import { appRoot } from '../src/node/paths';
import { kinsoku } from '../src/core/typeset';

export const fonts = loadFonts();
export const FREE_KEY = SEED_KEYS[0].key;
export const HOBBY_KEY = SEED_KEYS[1].key;
export const PRO_KEY = SEED_KEYS[2].key;

const UNLIMITED = { perMinute: 1_000_000 };

/** テスト用アプリ。既定では分間レートを事実上無制限にする */
export async function makeApp(
  opts: { now?: () => number; plans?: Partial<Record<PlanId, Partial<Plan>>>; rasterizer?: Rasterizer } = {},
) {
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
  const app = createApp({ kv, fonts, rasterizer: opts.rasterizer ?? resvgRasterizer, assets: createNodeAssets(appRoot() + '/public'), now, plans, lru: new LRU(), trustProxy: 'xff' });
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

/** 行配列 → 元テキスト（正規化・空白詰め後）の書記素インデックス上の改行位置 */
export function breakPositions(lines: string[], text: string): number[] {
  const seg = (s: string) => [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
  const gs = seg(text);
  const out: number[] = [];
  let p = 0;
  for (let li = 0; li < lines.length; li++) {
    let lg = seg(lines[li]);
    // 切り詰めの「…」は最終行の末尾だけ（本文の「……」と区別するため、一致しない場合だけ外す）
    if (li === lines.length - 1 && lg[lg.length - 1] === '…') {
      const rest = gs.slice(p).filter((g) => g !== ' ');
      if (rest.join('') !== lg.filter((g) => g !== ' ').join('')) lg = lg.slice(0, -1);
    }
    while (p < gs.length && (gs[p] === ' ' || gs[p] === '\n') && lg[0] !== gs[p]) p++;
    for (const g of lg) {
      if (gs[p] !== g) throw new Error(`行と元テキストが対応しません: "${lines[li]}" @${p} (${gs[p]} != ${g})`);
      p++;
    }
    if (li < lines.length - 1) out.push(p);
  }
  return out;
}

/** 分割禁止区間（数量表現・英数字の連なり）の内側で改行していれば、その区間を返す */
export function breaksInsideNoBreakSpan(lines: string[], text: string): string[] {
  const seg = (s: string) => [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
  const gs = seg(text);
  const spans = kinsoku.noBreakSpans(gs);
  // 英数字の連なりも区間として扱う
  let i = 0;
  while (i < gs.length) {
    if (kinsoku.ALNUM_RUN.test(gs[i])) {
      let j = i;
      while (j < gs.length && kinsoku.ALNUM_RUN.test(gs[j])) j++;
      if (j - i >= 2) spans.push({ start: i, end: j });
      i = j;
    } else i++;
  }
  const bad: string[] = [];
  for (const b of breakPositions(lines, text)) {
    for (const s of spans) if (s.start < b && b < s.end) bad.push(gs.slice(s.start, s.end).join(''));
  }
  return bad;
}

/** テスト用: 平文キーのレコードを書き換える */
export async function patchKey(kv: import('../src/core/store/kv').KVStore, key: string, patch: Record<string, unknown>) {
  const { findByKey, saveWithKey } = await import('../src/core/keys');
  const rec = await findByKey(kv, key);
  if (!rec) throw new Error('no such key');
  await saveWithKey(kv, key, { ...rec, ...patch });
}
