/**
 * 目標のファイルサイズ（「200KB 以下」など）に収まる画質を探す。
 * encode(quality, scale) は実際に書き出してバイト数を返す関数（テストでは偽物を渡す）。
 */

/** 「200KB」の 1KB。アップロード先がどちらで数えても超えないように 1000 バイトで計算する */
export const KB = 1000;

export type Encoded = { size: number };
export type EncodeFn<T extends Encoded> = (quality: number, scale: number) => Promise<T>;

export type SearchOptions = {
  /** 目標（バイト） */
  target: number;
  /** 画質の上限（0〜1）。ふつうは画質スライダーの値 */
  maxQuality: number;
  /** 画質の下限（0〜1） */
  minQuality?: number;
  /** 画質を下げても収まらないとき、縮小してよいか */
  allowShrink: boolean;
  /** 画質で調整できる形式か（PNG は false） */
  lossy: boolean;
  /** 二分探索の回数 */
  steps?: number;
};

export type SearchResult<T> = {
  best: T;
  quality: number;
  scale: number;
  /** 目標に収まったか */
  ok: boolean;
  /** 書き出しを試した回数 */
  tries: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * 画質の二分探索。収まる中でいちばん高い画質を選ぶ。
 * 最低画質でも収まらず、縮小してよいときは、サイズの比から縮小率を見積もって最大 4 回やり直す。
 */
export async function searchTarget<T extends Encoded>(encode: EncodeFn<T>, o: SearchOptions): Promise<SearchResult<T>> {
  const minQ = o.minQuality ?? 0.05;
  const maxQ = Math.max(minQ, Math.min(1, o.maxQuality));
  const steps = o.steps ?? 7;
  let tries = 0;
  const enc = async (q: number, s: number) => {
    tries++;
    return encode(round2(q), s);
  };

  const atScale = async (scale: number): Promise<{ r: T; q: number; ok: boolean }> => {
    const top = await enc(maxQ, scale);
    if (top.size <= o.target) return { r: top, q: round2(maxQ), ok: true };
    if (!o.lossy) return { r: top, q: round2(maxQ), ok: false };
    const bottom = await enc(minQ, scale);
    if (bottom.size > o.target) return { r: bottom, q: round2(minQ), ok: false };
    let lo = minQ;
    let hi = maxQ;
    let best = bottom;
    let bestQ = minQ;
    for (let i = 0; i < steps && hi - lo > 0.01; i++) {
      const mid = (lo + hi) / 2;
      const r = await enc(mid, scale);
      if (r.size <= o.target) {
        best = r;
        bestQ = mid;
        lo = mid;
      } else hi = mid;
    }
    return { r: best, q: round2(bestQ), ok: true };
  };

  let scale = 1;
  let res = await atScale(scale);
  if (res.ok || !o.allowShrink) return { best: res.r, quality: res.q, scale, ok: res.ok, tries };
  // 縮小: 面積はおおむねバイト数に比例するので、辺は平方根で縮める
  for (let i = 0; i < 4; i++) {
    const factor = Math.sqrt(o.target / res.r.size) * 0.95;
    scale = Math.max(0.02, scale * Math.min(0.95, factor));
    res = await atScale(scale);
    if (res.ok) break;
  }
  return { best: res.r, quality: res.q, scale: Math.round(scale * 1000) / 1000, ok: res.ok, tries };
}

/** 「200」「200KB」「1.5MB」「150 kb」などを KB の数値に。不正は null */
export function parseTargetKB(s: string): number | null {
  const t = s
    .replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, '')
    .toLowerCase();
  const m = /^(\d+(?:\.\d+)?)(kb|k|mb|m|キロ|メガ)?(バイト)?$/.exec(t);
  if (!m) return null;
  let v = Number(m[1]);
  if (m[2] === 'mb' || m[2] === 'm' || m[2] === 'メガ') v *= 1000;
  if (!(v >= 5) || v > 100_000) return null;
  return Math.round(v * 10) / 10;
}
