/** 決まった値から乱数列を作る（mulberry32）。E2E で選択肢の並びを固定するのに使う */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** URL の ?seed=<数値> から乱数関数を作る。無ければ Math.random */
export function randFromSearch(search: string): () => number {
  const s = new URLSearchParams(search).get('seed');
  if (s !== null && /^\d+$/.test(s)) return seededRandom(Number(s));
  return Math.random;
}
