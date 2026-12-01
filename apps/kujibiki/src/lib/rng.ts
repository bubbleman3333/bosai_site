/**
 * 乱数はすべて crypto.getRandomValues から作る（Math.random は使わない）。
 * 範囲つきの整数は「棄却法」で偏りをなくしている（2^32 を範囲で割った余りの端数を捨てる）。
 * テストでは決まった並びの乱数源に差し替えられるように、関数は乱数源 `src` を受け取る。
 */

/** 0 以上 2^32 未満の一様な整数を返す乱数源 */
export type Source = () => number;

const BUF = new Uint32Array(64);
let pos = BUF.length;

/** crypto.getRandomValues を 64 個ずつまとめて呼ぶ（速さのため） */
export const cryptoSource: Source = () => {
  if (pos >= BUF.length) {
    crypto.getRandomValues(BUF);
    pos = 0;
  }
  return BUF[pos++];
};

const TWO32 = 0x1_0000_0000;

/** 0 以上 n 未満の一様な整数（棄却法で偏りなし） */
export function randInt(n: number, src: Source = cryptoSource): number {
  if (!Number.isFinite(n) || n < 1) throw new RangeError('n は 1 以上');
  n = Math.floor(n);
  if (n === 1) return 0;
  if (n > TWO32) {
    // 2^32 を超える範囲（数字の乱数で大きな範囲を選んだとき）は 2 つ組み合わせる
    const hi = randInt(Math.ceil(n / TWO32), src);
    const v = hi * TWO32 + src();
    return v < n ? v : randInt(n, src);
  }
  const limit = TWO32 - (TWO32 % n);
  for (;;) {
    const x = src();
    if (x < limit) return x % n;
  }
}

/** min 以上 max 以下の整数 */
export function randRange(min: number, max: number, src: Source = cryptoSource): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return lo + randInt(hi - lo + 1, src);
}

/** 0 以上 1 未満の実数（53 ビット） */
export function randFloat(src: Source = cryptoSource): number {
  const a = src() >>> 5; // 27 ビット
  const b = src() >>> 6; // 26 ビット
  return (a * 67108864 + b) / 9007199254740992;
}

/** Fisher–Yates のシャッフル（新しい配列を返す） */
export function shuffle<T>(arr: readonly T[], src: Source = cryptoSource): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1, src);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 重みつきで 1 つ選ぶ（添字を返す）。重みは 0 以上の数。全部 0 なら -1 */
export function weightedIndex(weights: readonly number[], src: Source = cryptoSource): number {
  // 小数の重み（0.5 など）も扱えるよう、1000 倍した整数で選ぶ（整数どうしなら完全に一様）
  const ints = weights.map((w) => (Number.isFinite(w) && w > 0 ? Math.round(w * 1000) : 0));
  const total = ints.reduce((s, w) => s + w, 0);
  if (total <= 0) return -1;
  let r = randInt(total, src);
  for (let i = 0; i < ints.length; i++) {
    if (r < ints[i]) return i;
    r -= ints[i];
  }
  return ints.length - 1;
}

/**
 * 重複なしで k 個を選ぶ（添字の配列。選ばれた順）。重みがあれば重みに比例して 1 つずつ引く（応募口数）。
 * 重みが無いときはシャッフルの先頭 k 個と同じ。
 */
export function sampleIndices(n: number, k: number, weights?: readonly number[], src: Source = cryptoSource): number[] {
  const count = Math.max(0, Math.min(Math.floor(k), n));
  if (!weights) return shuffle(Array.from({ length: n }, (_, i) => i), src).slice(0, count);
  const left = Array.from({ length: n }, (_, i) => i);
  const w = left.map((i) => weights[i] ?? 1);
  const out: number[] = [];
  while (out.length < count && left.length) {
    let j = weightedIndex(w, src);
    if (j < 0) j = randInt(left.length, src); // 残りの重みが全部 0 なら等確率
    out.push(left[j]);
    left.splice(j, 1);
    w.splice(j, 1);
  }
  return out;
}

/** 決まった値を順に返す乱数源（テスト用） */
export function seqSource(values: number[]): Source {
  let i = 0;
  return () => values[i++ % values.length] >>> 0;
}

/** 再現できる擬似乱数（xorshift32。統計テスト用。本番では使わない） */
export function xorshiftSource(seed = 2463534242): Source {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x;
  };
}
