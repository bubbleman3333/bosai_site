/** 採点: 入力をそろえてから、答えと同じかを確かめる（全角・単位つき・帯分数も受け付ける） */
import type { Field, Problem } from '../gen/types.ts';
import { eq, isReduced, parseFrac, toHalf } from './frac.ts';

export function normalizeInput(raw: string, f: Field): string {
  let s = toHalf(raw).trim();
  if (f.suffix) s = s.split(f.suffix).join('');
  if (f.label) s = s.split(f.label).join('');
  return s.replace(/\s+/g, f.kind === 'frac' ? ' ' : '').trim();
}

const NUM = /^-?\d+(?:\.\d+)?$/;
const CMP: Record<string, string> = { '>': '>', '＞': '>', '<': '<', '＜': '<', '=': '=', '＝': '=' };

export function checkField(f: Field, raw: string): boolean {
  const s = normalizeInput(raw, f);
  if (!s) return f.answer === '0' && f.label === 'あまり';
  switch (f.kind ?? 'num') {
    case 'cmp':
      return CMP[s] === f.answer;
    case 'text':
      return s.replace(/\s+/g, '') === f.answer;
    case 'frac': {
      const v = parseFrac(s);
      const a = parseFrac(f.answer);
      if (!v || !a) return false;
      // 帯分数の分数部分は真分数であること（1と4/3 は ×）
      const m = s.match(/^\d+(?:と| )(\d+)\/(\d+)$/);
      if (m && +m[1] >= +m[2]) return false;
      // 約分してあること（値が同じでも 2/4 は ×）
      return eq(v, a) && isReduced(v);
    }
    default:
      return NUM.test(s) && NUM.test(f.answer) && Number(s) === Number(f.answer);
  }
}

export function checkProblem(p: Problem, inputs: string[]): boolean[] {
  return p.fields.map((f, i) => checkField(f, inputs[i] ?? ''));
}
