/** たし算・ひき算・かけ算・九九・わり算・□を使った式 */
import { digitCount, hasBorrow, hasCarry } from '../lib/carry.ts';
import type { Rng } from '../lib/rng.ts';
import type { Problem, Tok } from './types.ts';

export type CarryMode = 'any' | 'none' | 'must';

const n = (v: number | string): Tok => ({ t: 'n', v: String(v) });
const op = (v: string): Tok => ({ t: 'op', v });
const box: Tok = { t: 'box', field: 0 };

/** d 桁の数（先頭は 0 以外） */
export function randDigits(rng: Rng, d: number): number {
  if (d <= 1) return rng.int(1, 9);
  return rng.int(10 ** (d - 1), 10 ** d - 1);
}

/** 繰り上がりなしのたし算を桁ごとに作る（a は da 桁、b は db 桁、da ≥ db） */
function addNoCarry(rng: Rng, da: number, db: number): [number, number] {
  let a = 0, b = 0;
  for (let i = 0; i < da; i++) {
    const lead = i === da - 1;
    const bLead = i === db - 1;
    const inB = i < db;
    // b の桁（先頭は 1 以上）を先に決め、a の桁は 9 - b の範囲で
    const bd = inB ? rng.int(bLead ? 1 : 0, lead ? 8 : 9) : 0;
    const ad = rng.int(lead ? 1 : 0, 9 - bd);
    a += ad * 10 ** i;
    b += bd * 10 ** i;
  }
  return [a, b];
}

export type AddOpts = { da: number; db: number; carry: CarryMode };
export function genAdd(rng: Rng, o: AddOpts, layout: 'expr' | 'hissan'): Problem {
  let da = clampD(o.da), db = clampD(o.db);
  if (db > da) [da, db] = [db, da];
  let a = 0, b = 0;
  if (o.carry === 'none') {
    if (da === 1 && db === 1) {
      a = rng.int(1, 8);
      b = rng.int(1, 9 - a);
    } else [a, b] = addNoCarry(rng, da, db);
  } else {
    for (let i = 0; i < 200; i++) {
      a = randDigits(rng, da);
      b = randDigits(rng, db);
      if (o.carry === 'any' || hasCarry(a, b)) break;
    }
    if (o.carry === 'must' && !hasCarry(a, b)) {
      // 一の位で必ず繰り上がるように作り直す
      const a0 = rng.int(1, 9), b0 = rng.int(10 - a0, 9);
      a = Math.floor(a / 10) * 10 + a0;
      b = Math.floor(b / 10) * 10 + b0;
    }
  }
  if (rng.chance(0.5) && da === db) [a, b] = [b, a];
  const c = hasCarry(a, b);
  const sum = a + b;
  return {
    view: layout,
    expr: [n(a), op('+'), n(b), op('='), box],
    hissan: layout === 'hissan' ? { op: '+', a: String(a), b: String(b), result: String(sum) } : undefined,
    fields: [{ answer: String(sum) }],
    tag: c ? 'たし算（くり上がりあり）' : 'たし算（くり上がりなし）',
    key: `add:${a}+${b}`,
  };
}

const clampD = (d: number) => Math.max(1, Math.min(5, Math.round(d) || 1));

export type SubOpts = { da: number; db: number; borrow: CarryMode };
/** ひき算。答えは 0 以上。da 桁 − db 桁 */
export function genSub(rng: Rng, o: SubOpts, layout: 'expr' | 'hissan'): Problem {
  let da = clampD(o.da), db = clampD(o.db);
  if (db > da) [da, db] = [db, da];
  let a = 0, b = 0;
  for (let i = 0; i < 400; i++) {
    if (o.borrow === 'none') {
      // 桁ごとに a の桁 ≥ b の桁
      a = 0; b = 0;
      for (let k = 0; k < da; k++) {
        const lead = k === da - 1;
        const ad = rng.int(lead ? 1 : 0, 9);
        const bd = k < db ? rng.int(k === db - 1 ? Math.min(1, ad) : 0, ad) : 0;
        a += ad * 10 ** k;
        b += bd * 10 ** k;
      }
    } else {
      a = randDigits(rng, da);
      b = randDigits(rng, db);
      if (b > a) [a, b] = [b, a];
    }
    if (digitCount(a) !== da || digitCount(b) !== db || b === 0) continue;
    if (o.borrow === 'none' && hasBorrow(a, b)) continue;
    if (o.borrow === 'must' && !hasBorrow(a, b)) continue;
    break;
  }
  if (o.borrow === 'must' && !hasBorrow(a, b)) {
    // 例外的に作れなかったとき（1 けた − 1 けた など）は「十いくつ − 1 けた」の形に
    const b0 = rng.int(2, 9), a0 = rng.int(0, b0 - 1);
    a = (da === 1 ? 10 : Math.max(10, Math.floor(a / 10) * 10)) + a0;
    b = Math.floor(b / 10) * 10 + b0;
    if (b >= a) b = b0;
  }
  const diff = a - b;
  return {
    view: layout,
    expr: [n(a), op('−'), n(b), op('='), box],
    hissan: layout === 'hissan' ? { op: '-', a: String(a), b: String(b), result: String(diff) } : undefined,
    fields: [{ answer: String(diff) }],
    tag: hasBorrow(a, b) ? 'ひき算（くり下がりあり）' : 'ひき算（くり下がりなし）',
    key: `sub:${a}-${b}`,
  };
}

/** 1 けた − 1 けた の繰り下がりは作れないので、「十いくつ − 1 けた」にする（1 年生の繰り下がり） */
export type Sub1Opts = { borrow: CarryMode };
export function genSubTeens(rng: Rng, o: Sub1Opts): Problem {
  let a = 0, b = 0;
  for (let i = 0; i < 200; i++) {
    a = rng.int(11, 18);
    b = rng.int(2, 9);
    const br = a % 10 < b;
    if (a - b < 0) continue;
    if (o.borrow === 'must' && !br) continue;
    if (o.borrow === 'none' && br) continue;
    break;
  }
  return {
    view: 'expr',
    expr: [n(a), op('−'), n(b), op('='), box],
    fields: [{ answer: String(a - b) }],
    tag: a % 10 < b ? 'ひき算（くり下がりあり）' : 'ひき算（くり下がりなし）',
    key: `sub:${a}-${b}`,
  };
}

export type KukuOpts = { dans: number[]; order: 'random' | 'up' | 'down' };
/** 九九。order が up/down のときは index 番目の問題を段の順番どおりに */
export function genKuku(rng: Rng, o: KukuOpts, index: number): Problem {
  const dans = o.dans.length ? [...o.dans].sort((x, y) => x - y) : [1, 2, 3, 4, 5, 6, 7, 8, 9];
  let a: number, b: number;
  if (o.order === 'random') {
    a = rng.pick(dans);
    b = rng.int(1, 9);
  } else {
    const k = index % (dans.length * 9);
    a = dans[Math.floor(k / 9)];
    b = o.order === 'up' ? (k % 9) + 1 : 9 - (k % 9);
  }
  return {
    view: 'expr',
    expr: [n(a), op('×'), n(b), op('='), box],
    fields: [{ answer: String(a * b) }],
    tag: `${a}のだん`,
    key: o.order === 'random' ? `kuku:${a}x${b}` : `kuku:${a}x${b}:${index}`,
  };
}

export type MulOpts = { da: number; db: number };
export function genMul(rng: Rng, o: MulOpts, layout: 'expr' | 'hissan'): Problem {
  const da = clampD(o.da), db = Math.min(clampD(o.db), 3);
  let a = randDigits(rng, da), b = randDigits(rng, db);
  // 1 や 10 の倍数ばかりにならないように
  for (let i = 0; i < 20 && (b === 1 || a % 10 === 0 || (db > 1 && b % 10 === 0)); i++) {
    a = randDigits(rng, da);
    b = randDigits(rng, db);
  }
  const partials = db > 1 ? String(b).split('').reverse().map((d) => String(a * +d)) : undefined;
  return {
    view: layout,
    expr: [n(a), op('×'), n(b), op('='), box],
    hissan: layout === 'hissan' ? { op: '×', a: String(a), b: String(b), result: String(a * b), partials } : undefined,
    fields: [{ answer: String(a * b) }],
    tag: `かけ算（${da}けた×${db}けた）`,
    key: `mul:${a}x${b}`,
  };
}

export type DivOpts = {
  /** kuku: 九九の範囲（わられる数 ≤ 81、わる数 1 けた） */
  range: 'kuku' | 'custom';
  da: number;
  db: number;
  rem: 'none' | 'some' | 'mix';
};
export function genDiv(rng: Rng, o: DivOpts, layout: 'expr' | 'hissan'): Problem {
  let a = 0, b = 0, q = 0, r = 0;
  const wantRem = o.rem === 'some' ? true : o.rem === 'none' ? false : rng.chance(0.5);
  for (let i = 0; i < 400; i++) {
    if (o.range === 'kuku') {
      b = rng.int(2, 9);
      q = rng.int(1, 9);
      r = wantRem ? rng.int(1, b - 1) : 0;
      a = b * q + r;
      if (wantRem && a > 89) continue;
      break;
    }
    const da = clampD(o.da), db = Math.min(clampD(o.db), da, 3);
    b = randDigits(rng, db);
    if (b === 1) continue;
    if (wantRem) {
      a = randDigits(rng, da);
      q = Math.floor(a / b);
      r = a % b;
      if (q === 0 || r === 0) continue;
    } else {
      const qMin = Math.max(1, Math.ceil(10 ** (da - 1) / b));
      const qMax = Math.floor((10 ** da - 1) / b);
      if (qMax < qMin) continue;
      q = rng.int(qMin, qMax);
      a = b * q;
      r = 0;
    }
    if (digitCount(a) !== da) continue;
    break;
  }
  return {
    view: layout,
    expr: o.rem !== 'none' ? [n(a), op('÷'), n(b), op('='), box, { t: 'txt', v: 'あまり' }, { t: 'box', field: 1 }] : [n(a), op('÷'), n(b), op('='), box],
    hissan: layout === 'hissan' ? { op: '÷', a: String(a), b: String(b), q: String(q), r: String(r) } : undefined,
    fields: o.rem !== 'none' ? [{ answer: String(q) }, { label: 'あまり', answer: String(r) }] : [{ answer: String(q) }],
    tag: r > 0 ? 'わり算（あまりあり）' : 'わり算（あまりなし）',
    key: `div:${a}/${b}`,
  };
}

export type BoxOpts = { ops: ('+' | '-' | '×' | '÷')[]; max: number };
/** □を使った式（□ + 5 = 12 など）。max は数の大きさの上限（20・100・1000） */
export function genBox(rng: Rng, o: BoxOpts): Problem {
  const ops = o.ops.length ? o.ops : ['+', '-'];
  const which = rng.pick(ops);
  const max = Math.max(10, o.max);
  let a: number, b: number, c: number, sym: string;
  if (which === '+' || which === '-') {
    c = rng.int(3, max);
    a = rng.int(1, c - 1);
    b = c - a; // a + b = c
    sym = '+';
    if (which === '-') {
      // c − a = b
      sym = '−';
      [a, b, c] = [c, a, b];
    }
  } else {
    const lim = max <= 100 ? 9 : 12;
    a = rng.int(2, lim);
    b = rng.int(2, 9);
    c = a * b;
    sym = '×';
    if (which === '÷') {
      sym = '÷';
      [a, b, c] = [c, a, b];
    }
  }
  // □にする場所（左・右）。答えの場所は 1 つ
  const pos = rng.int(0, 1);
  const parts: Tok[] = pos === 0 ? [box, op(sym), n(b), op('='), n(c)] : [n(a), op(sym), box, op('='), n(c)];
  const ans = pos === 0 ? a : b;
  return {
    view: 'expr',
    expr: parts,
    fields: [{ answer: String(ans) }],
    tag: `□を使った式（${sym}）`,
    key: `box:${a}${sym}${b}=${c}:${pos}`,
  };
}
