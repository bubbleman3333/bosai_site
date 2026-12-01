/** 筆算の位ごとに見て、繰り上がり・繰り下がりがあるか */
const digits = (n: number) => String(Math.abs(n)).split('').reverse().map(Number);

/** たし算で繰り上がりが 1 回でもあるか */
export function hasCarry(a: number, b: number): boolean {
  const x = digits(a), y = digits(b);
  let c = 0;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const s = (x[i] ?? 0) + (y[i] ?? 0) + c;
    if (s >= 10) return true;
    c = 0;
  }
  return false;
}

/** ひき算（a ≥ b）で繰り下がりが 1 回でもあるか */
export function hasBorrow(a: number, b: number): boolean {
  const x = digits(a), y = digits(b);
  for (let i = 0; i < x.length; i++) if ((x[i] ?? 0) < (y[i] ?? 0)) return true;
  return false;
}

/** 桁数 */
export const digitCount = (n: number) => String(Math.abs(Math.trunc(n))).length;
