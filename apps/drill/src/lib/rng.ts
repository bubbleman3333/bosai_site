/**
 * シードつきの乱数。同じシード（文字列）からは、いつ・どの端末でも同じ問題が作られる。
 * - シード文字列 → 32 ビットの種（cyrb53 風のハッシュ）→ sfc32（周期が長く、偏りが小さい）
 * - 範囲の整数は棄却法で作る（余りの偏りなし）
 * - 新しいシード自体は crypto.getRandomValues で作る（予測されにくく、公平）
 */
export type Rng = {
  /** [0, 2^32) の整数 */
  u32(): number;
  /** min 以上 max 以下の整数（偏りなし） */
  int(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  shuffle<T>(arr: T[]): T[];
  chance(p: number): boolean;
};

/** 文字列 → 128 ビット分の種（4 つの 32 ビット整数） */
export function hashSeed(str: string): [number, number, number, number] {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const h3 = Math.imul(h1 ^ 0x9e3779b9, 0x85ebca6b) ^ h2;
  const h4 = Math.imul(h2 ^ 0x7f4a7c15, 0xc2b2ae35) ^ h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export function createRng(seed: string): Rng {
  let [a, b, c, d] = hashSeed(seed);
  const u32 = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b + d) >>> 0;
    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) >>> 0;
    return t >>> 0;
  };
  // 立ち上がりの相関を消すため数回捨てる
  for (let i = 0; i < 15; i++) u32();
  const int = (min: number, max: number) => {
    if (!Number.isFinite(min) || !Number.isFinite(max)) throw new Error('範囲が不正です');
    if (max < min) [min, max] = [max, min];
    const span = max - min + 1;
    if (span <= 1) return min;
    if (span > 0x100000000) throw new Error('範囲が広すぎます');
    const limit = 0x100000000 - (0x100000000 % span);
    let x = u32();
    while (x >= limit) x = u32();
    return min + (x % span);
  };
  return {
    u32,
    int,
    pick: (arr) => arr[int(0, arr.length - 1)],
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = int(0, i);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    chance: (p) => u32() / 0x100000000 < p,
  };
}

const SEED_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';

/** 新しいシード（読みやすい 6 文字）。暗号用の乱数から、棄却法で偏りなく */
export function randomSeed(len = 6): string {
  const out: string[] = [];
  const buf = new Uint8Array(1);
  const limit = 256 - (256 % SEED_CHARS.length);
  while (out.length < len) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) out.push(SEED_CHARS[buf[0] % SEED_CHARS.length]);
  }
  return out.join('');
}

/** 日付のシード（毎日違う問題）。端末のローカル日付 */
export function dailySeed(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `day-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** シードとして使える文字列にそろえる（空白を除き、長すぎるものは切る） */
export function cleanSeed(s: string): string {
  return s.replace(/\s+/g, '').slice(0, 40);
}
