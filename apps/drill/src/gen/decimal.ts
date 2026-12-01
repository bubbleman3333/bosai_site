/** 小数の計算。値は 10^p 倍した整数で持ち、誤差なしで計算する */
import type { Rng } from '../lib/rng.ts';
import type { Problem, Tok } from './types.ts';

/** 10^p 倍の整数 → 「3.5」のような文字列（末尾の 0 は消す） */
export function fmtDec(v: number, p: number): string {
  const neg = v < 0;
  const s = String(Math.abs(v)).padStart(p + 1, '0');
  let out = p ? `${s.slice(0, s.length - p)}.${s.slice(s.length - p)}` : s;
  if (p) out = out.replace(/0+$/, '').replace(/\.$/, '');
  return (neg ? '-' : '') + out;
}

/** 「3.5」→ 10^p 倍の整数（小数点以下が p 桁を超えるときは null） */
export function parseDec(s: string, p: number): number | null {
  const m = s.trim().match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!m || (!m[2] && !m[3])) return null;
  const frac = m[3] ?? '';
  if (frac.replace(/0+$/, '').length > p) return null;
  const v = Number((m[2] || '0') + frac.padEnd(p, '0').slice(0, p));
  return m[1] ? -v : v;
}

export type DecOpts = {
  kind: 'add' | 'sub' | 'mulInt' | 'divInt' | 'mulDec' | 'divDec';
  /** 小数点以下の桁数（1・2） */
  places: number;
  /** 整数部分の最大の桁数（1・2） */
  intDigits: number;
};

const n = (v: string): Tok => ({ t: 'n', v });
const op = (v: string): Tok => ({ t: 'op', v });
const box: Tok = { t: 'box', field: 0 };

/** 小数部分が 0 でない値（10^p 倍）。整数部分は intDigits 桁まで */
function decVal(rng: Rng, p: number, intDigits: number): number {
  const scale = 10 ** p;
  const maxInt = 10 ** intDigits - 1;
  for (;;) {
    const v = rng.int(1, (maxInt + 1) * scale - 1);
    if (v % 10 !== 0 || p === 0) return v;
  }
}

export function genDec(rng: Rng, o: DecOpts, layout: 'expr' | 'hissan'): Problem {
  const p = Math.max(1, Math.min(2, o.places || 1));
  const id = Math.max(1, Math.min(2, o.intDigits || 1));
  const S = 10 ** p;
  let a: string, b: string, ans: string, sym: string;
  let hop: '+' | '-' | '×' | null = null;
  switch (o.kind) {
    case 'add': {
      // 片方は 1 桁少ない小数点以下（2.5 + 1.25 のように位をそろえる練習）にすることも
      const x = decVal(rng, p, id);
      const y = p === 2 && rng.chance(0.3) ? decVal(rng, 1, id) * 10 : decVal(rng, p, id);
      a = fmtDec(x, p); b = fmtDec(y, p); ans = fmtDec(x + y, p); sym = '+'; hop = '+';
      break;
    }
    case 'sub': {
      let x = decVal(rng, p, id), y = decVal(rng, p, id);
      if (x === y) x += S;
      if (y > x) [x, y] = [y, x];
      a = fmtDec(x, p); b = fmtDec(y, p); ans = fmtDec(x - y, p); sym = '−'; hop = '-';
      break;
    }
    case 'mulInt': {
      const x = decVal(rng, p, id), k = rng.int(2, id > 1 ? 30 : 9);
      a = fmtDec(x, p); b = String(k); ans = fmtDec(x * k, p); sym = '×'; hop = '×';
      break;
    }
    case 'divInt': {
      // 割り切れる: (q × k) ÷ k = q
      const q = decVal(rng, p, 1), k = rng.int(2, 9);
      a = fmtDec(q * k, p); b = String(k); ans = fmtDec(q, p); sym = '÷';
      break;
    }
    case 'mulDec': {
      const x = decVal(rng, 1, id), y = decVal(rng, 1, 1);
      a = fmtDec(x, 1); b = fmtDec(y, 1); ans = fmtDec(x * y, 2); sym = '×'; hop = '×';
      break;
    }
    case 'divDec': {
      // わる数は小数第 1 位まで、商は整数か小数第 1 位まで（割り切れる）
      const y = decVal(rng, 1, 1);
      const q = rng.chance(0.5) ? rng.int(2, 9) * 10 : decVal(rng, 1, 1);
      a = fmtDec(q * y, 2); b = fmtDec(y, 1); ans = fmtDec(q, 1); sym = '÷';
      break;
    }
  }
  const canHissan = layout === 'hissan' && hop !== null;
  return {
    view: canHissan ? 'hissan' : 'expr',
    expr: [n(a), op(sym), n(b), op('='), box],
    hissan: canHissan ? { op: hop!, a, b, result: ans } : undefined,
    fields: [{ answer: ans, kind: 'num' }],
    tag: `小数の${sym === '+' ? 'たし算' : sym === '−' ? 'ひき算' : sym === '×' ? 'かけ算' : 'わり算'}`,
    key: `dec:${a}${sym}${b}`,
  };
}
