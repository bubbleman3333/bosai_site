/**
 * 乱数はすべて crypto.getRandomValues から作る（Math.random は使わない）。
 * 範囲つきの整数は「棄却法」で偏りをなくしている（2^32 を範囲で割った余りの端数を捨てる）。
 * テストでは決まった並びの乱数源に差し替えられるよう、関数は乱数源 `src` を受け取る。
 */

/** 0 以上 2^32 未満の一様な整数を返す乱数源 */
export type Source = () => number;

const BUF = new Uint32Array(64);
let pos = BUF.length;

/** crypto.getRandomValues を 64 個ずつまとめて呼ぶ（速さのため）。使った値はすぐ 0 で消す */
export const cryptoSource: Source = () => {
  if (pos >= BUF.length) {
    crypto.getRandomValues(BUF);
    pos = 0;
  }
  const v = BUF[pos];
  BUF[pos++] = 0;
  return v;
};

const TWO32 = 0x1_0000_0000;

/** 0 以上 n 未満の一様な整数（棄却法で偏りなし。n は 2^32 以下） */
export function randInt(n: number, src: Source = cryptoSource): number {
  if (!Number.isFinite(n) || n < 1 || n > TWO32) throw new RangeError('n は 1 以上 2^32 以下');
  n = Math.floor(n);
  if (n === 1) return 0;
  const limit = TWO32 - (TWO32 % n);
  for (;;) {
    const x = src();
    if (x < limit) return x % n;
  }
}

/** 文字の集まりから 1 文字（コードポイント単位） */
export function pick<T>(arr: readonly T[], src: Source = cryptoSource): T {
  return arr[randInt(arr.length, src)];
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

/** n バイトの乱数 */
export function randomBytes(n: number, src: Source = cryptoSource): Uint8Array {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 4) {
    const v = src();
    for (let k = 0; k < 4 && i + k < n; k++) out[i + k] = (v >>> (k * 8)) & 0xff;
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
