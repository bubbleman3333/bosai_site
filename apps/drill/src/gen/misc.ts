/** 文章題・時計・お金・数の大小・単位の換算 */
import { addMinutes } from '../lib/clock.ts';
import { cmp, frac, gcd, type Frac } from '../lib/frac.ts';
import type { Rng } from '../lib/rng.ts';
import { fmtDec } from './decimal.ts';
import type { Problem, Tok } from './types.ts';

const n = (v: number | string): Tok => ({ t: 'n', v: String(v) });
const op = (v: string): Tok => ({ t: 'op', v });
const txt = (v: string): Tok => ({ t: 'txt', v });
const box = (field = 0): Tok => ({ t: 'box', field });

/* ---------------- 文章題（オリジナルの短い文） ---------------- */

const ITEMS = [
  { w: 'あめ', u: 'こ' },
  { w: 'えんぴつ', u: '本' },
  { w: 'おりがみ', u: 'まい' },
  { w: 'クッキー', u: 'まい' },
  { w: 'ボール', u: 'こ' },
  { w: 'シール', u: 'まい' },
  { w: 'みかん', u: 'こ' },
  { w: 'ノート', u: 'さつ' },
  { w: 'カード', u: 'まい' },
  { w: 'ビー玉', u: 'こ' },
];
const PEOPLE = ['ゆいさん', 'はるとさん', 'あおいさん', 'そうたさん', 'りんさん', 'けんたさん', 'みおさん', 'ことねさん'];

export type WordOpts = { ops: ('+' | '-' | '×' | '÷' | 'r')[]; max: number };

export function genWord(rng: Rng, o: WordOpts): Problem {
  const ops = o.ops.length ? o.ops : ['+', '-'];
  const which = rng.pick(ops);
  const it = rng.pick(ITEMS);
  const [p, q] = rng.shuffle([...PEOPLE]).slice(0, 2);
  const max = Math.max(10, o.max);
  const { w, u } = it;
  let text: string, formula: Tok[], fields: Problem['fields'], tag: string;
  if (which === '+') {
    const a = rng.int(2, max - 2), b = rng.int(1, max - a);
    text = rng.chance(0.5)
      ? `${p}は ${w}を ${a}${u} もっています。${b}${u} もらうと、ぜんぶで なん${u}に なりますか。`
      : `${w}が はこに ${a}${u}、ふくろに ${b}${u} あります。あわせて なん${u} ありますか。`;
    formula = [n(a), op('+'), n(b), op('='), n(a + b)];
    fields = [{ answer: String(a + b), suffix: u }];
    tag = '文章題（たし算）';
  } else if (which === '-') {
    const a = rng.int(3, max), b = rng.int(1, a - 1);
    text = rng.chance(0.5)
      ? `${w}が ${a}${u} あります。${b}${u} つかうと、のこりは なん${u}ですか。`
      : `${p}は ${w}を ${a}${u}、${q}は ${b}${u} もっています。ちがいは なん${u}ですか。`;
    formula = [n(a), op('−'), n(b), op('='), n(a - b)];
    fields = [{ answer: String(a - b), suffix: u }];
    tag = '文章題（ひき算）';
  } else if (which === '×') {
    const a = rng.int(2, 9), b = rng.int(2, 9);
    text = rng.chance(0.5)
      ? `${w}を 1人に ${a}${u}ずつ、${b}人に くばります。ぜんぶで なん${u} いりますか。`
      : `${w}が ${a}${u}ずつ 入った ふくろが ${b}ふくろ あります。ぜんぶで なん${u}ですか。`;
    formula = [n(a), op('×'), n(b), op('='), n(a * b)];
    fields = [{ answer: String(a * b), suffix: u }];
    tag = '文章題（かけ算）';
  } else if (which === '÷') {
    const b = rng.int(2, 9), c = rng.int(2, 9), a = b * c;
    if (rng.chance(0.5)) {
      text = `${w}が ${a}${u} あります。${b}人で 同じ数ずつ 分けると、1人 なん${u}に なりますか。`;
      fields = [{ answer: String(c), suffix: u }];
    } else {
      text = `${w}が ${a}${u} あります。1人に ${b}${u}ずつ 分けると、なん人に 分けられますか。`;
      fields = [{ answer: String(c), suffix: '人' }];
    }
    formula = [n(a), op('÷'), n(b), op('='), n(c)];
    tag = '文章題（わり算）';
  } else {
    const b = rng.int(3, 9), c = rng.int(2, 9), r = rng.int(1, b - 1), a = b * c + r;
    text = `${w}が ${a}${u} あります。1人に ${b}${u}ずつ 分けると、なん人に 分けられて、なん${u} あまりますか。`;
    formula = [n(a), op('÷'), n(b), op('='), n(c), txt('あまり'), n(r)];
    fields = [{ answer: String(c), suffix: '人' }, { label: 'あまり', answer: String(r), suffix: u }];
    tag = '文章題（あまりのあるわり算）';
  }
  return { view: 'word', text, expr: formula, fields, tag, key: `w:${text}` };
}

/* ---------------- 時計 ---------------- */

export type ClockOpts = { level: 'hour' | 'half' | 'five' | 'minute'; mode: 'read' | 'after' };

export function genClock(rng: Rng, o: ClockOpts): Problem {
  const h = rng.int(1, 12);
  const m = o.level === 'hour' ? 0 : o.level === 'half' ? rng.pick([0, 30]) : o.level === 'five' ? rng.int(0, 11) * 5 : rng.int(0, 59);
  if (o.mode === 'after') {
    const add = rng.pick(o.level === 'minute' ? [5, 10, 15, 20, 25, 35, 40, 45, 50] : [10, 20, 30, 40, 50, 60, 90]);
    const t = addMinutes(h, m, add);
    return {
      view: 'clock',
      clock: { h, m, after: add },
      text: `${add >= 60 ? `${Math.floor(add / 60)}時間${add % 60 ? `${add % 60}分` : ''}` : `${add}分`}後の 時こくは？`,
      fields: [{ answer: String(t.h), suffix: '時' }, { answer: String(t.m), suffix: '分' }],
      tag: '時こくと時間',
      key: `ca:${h}:${m}+${add}`,
    };
  }
  return {
    view: 'clock',
    clock: { h, m },
    fields: o.level === 'hour' ? [{ answer: String(h), suffix: '時' }] : [{ answer: String(h), suffix: '時' }, { answer: String(m), suffix: '分' }],
    tag: o.level === 'hour' ? '時計（なん時）' : o.level === 'half' ? '時計（なん時半）' : o.level === 'five' ? '時計（5分きざみ）' : '時計（1分きざみ）',
    key: `c:${h}:${m}`,
  };
}

/* ---------------- お金 ---------------- */

export const COINS = [1, 5, 10, 50, 100, 500] as const;
export const BILLS = [1000, 5000, 10000] as const;
export type MoneyOpts = { level: 'small' | 'coins' | 'bills'; mode: 'count' | 'change' };

export function genMoney(rng: Rng, o: MoneyOpts): Problem {
  const kinds: number[] = o.level === 'small' ? [1, 5, 10, 50] : o.level === 'coins' ? [1, 5, 10, 50, 100, 500] : [10, 50, 100, 500, 1000, 5000, 10000];
  if (o.mode === 'change') {
    const pay = o.level === 'small' ? 100 : o.level === 'coins' ? rng.pick([500, 1000]) : rng.pick([1000, 5000, 10000]);
    const step = pay <= 100 ? 1 : pay <= 1000 ? 10 : 100;
    const price = rng.int(Math.ceil((pay * 0.2) / step), Math.floor((pay - step) / step)) * step;
    return {
      view: 'money',
      money: [pay],
      text: `${price}円の ものを 買って、${pay}円 はらいました。おつりは いくらですか。`,
      fields: [{ answer: String(pay - price), suffix: '円' }],
      tag: 'お金（おつり）',
      key: `mc:${pay}-${price}`,
    };
  }
  const count = rng.int(3, o.level === 'bills' ? 7 : 8);
  const items: number[] = [];
  for (let i = 0; i < count; i++) items.push(rng.pick(kinds));
  items.sort((a, b) => b - a);
  const total = items.reduce((s, x) => s + x, 0);
  return {
    view: 'money',
    money: items,
    fields: [{ answer: String(total), suffix: '円' }],
    tag: o.level === 'bills' ? 'お金（おさつ）' : 'お金（こうか）',
    key: `m:${items.join(',')}`,
  };
}

/* ---------------- 数の大小 ---------------- */

export type CompareOpts = { range: '10' | '100' | '1000' | '10000' | 'oku' | 'dec' | 'frac' };

export function genCompare(rng: Rng, o: CompareOpts): Problem {
  let a: Tok, b: Tok, sign: number;
  let key: string;
  if (o.range === 'frac') {
    const mk = (): Frac => {
      for (;;) {
        const d = rng.int(2, 12), nn = rng.int(1, d - 1);
        if (gcd(nn, d) === 1) return frac(nn, d);
      }
    };
    const x = mk();
    let y = mk();
    if (rng.chance(0.15)) {
      const k = rng.int(2, 3);
      y = frac(x.n * k, x.d * k);
    }
    sign = cmp(x, y);
    a = { t: 'f', n: x.n, d: x.d };
    b = { t: 'f', n: y.n, d: y.d };
    key = `cf:${x.n}/${x.d}-${y.n}/${y.d}`;
  } else if (o.range === 'dec') {
    const x = rng.int(1, 999);
    let y = rng.chance(0.5) ? x + rng.int(-9, 9) : rng.int(1, 999);
    if (y <= 0) y = x + 1;
    const px = rng.chance(0.5) ? 2 : 1, py = rng.chance(0.5) ? 2 : 1;
    const xv = px === 2 ? x : x * 10, yv = py === 2 ? y : y * 10;
    sign = Math.sign(xv - yv);
    a = n(fmtDec(x, px));
    b = n(fmtDec(y, py));
    key = `cd:${xv}-${yv}`;
  } else if (o.range === 'oku') {
    const big = () => rng.int(1, 9999) * 10 ** rng.int(4, 8);
    const x = big();
    const y = rng.chance(0.5) ? x + rng.pick([-1, 1]) * 10 ** rng.int(4, 7) : big();
    sign = Math.sign(x - y);
    a = n(toKanjiNum(x));
    b = n(toKanjiNum(y));
    key = `co:${x}-${y}`;
  } else {
    const max = Number(o.range);
    const x = rng.int(0, max);
    // 近い数どうしをよく出す（位をくらべる練習）
    let y = rng.chance(0.6) ? x + rng.int(-Math.ceil(max / 10), Math.ceil(max / 10)) : rng.int(0, max);
    y = Math.max(0, Math.min(max, y));
    if (rng.chance(0.1)) y = x;
    sign = Math.sign(x - y);
    a = n(x.toLocaleString('ja-JP'));
    b = n(y.toLocaleString('ja-JP'));
    key = `cn:${x}-${y}`;
  }
  const ans = sign > 0 ? '>' : sign < 0 ? '<' : '=';
  return {
    view: 'expr',
    expr: [a, box(), b],
    fields: [{ answer: ans, kind: 'cmp' }],
    tag: o.range === 'frac' ? '大小（分数）' : o.range === 'dec' ? '大小（小数）' : '数の大小',
    key,
  };
}

/** 大きな数を「3億2000万」のように万・億で区切る */
export function toKanjiNum(x: number): string {
  const oku = Math.floor(x / 1e8), man = Math.floor((x % 1e8) / 1e4), rest = x % 1e4;
  return `${oku ? `${oku}億` : ''}${man ? `${man}万` : ''}${rest || (!oku && !man) ? rest : ''}`;
}

/* ---------------- 単位の換算 ---------------- */

type Pair = { big: string; small: string; r: number; group: string };
const PAIRS: Pair[] = [
  { big: 'cm', small: 'mm', r: 10, group: 'length' },
  { big: 'm', small: 'cm', r: 100, group: 'length' },
  { big: 'km', small: 'm', r: 1000, group: 'km' },
  { big: 'L', small: 'dL', r: 10, group: 'volume' },
  { big: 'dL', small: 'mL', r: 100, group: 'volume' },
  { big: 'L', small: 'mL', r: 1000, group: 'volume' },
  { big: 'kg', small: 'g', r: 1000, group: 'weight' },
  { big: 't', small: 'kg', r: 1000, group: 'weight' },
  { big: '分', small: '秒', r: 60, group: 'time' },
  { big: '時間', small: '分', r: 60, group: 'time' },
];
export type UnitGroup = 'length' | 'km' | 'volume' | 'weight' | 'time';
export type UnitOpts = { groups: UnitGroup[] };
const GROUP_NAME: Record<string, string> = { length: '長さ', km: '長さ', volume: 'かさ', weight: '重さ', time: '時間' };

export function genUnit(rng: Rng, o: UnitOpts): Problem {
  const groups = o.groups.length ? o.groups : ['length'];
  const pool = PAIRS.filter((p) => groups.includes(p.group as never));
  const pr = rng.pick(pool);
  const form = rng.int(0, 3);
  const a = rng.int(1, 9);
  const b = rng.int(1, pr.r - 1);
  let expr: Tok[], fields: Problem['fields'];
  switch (form) {
    case 0: // 3 m = □ cm
      expr = [n(a), txt(pr.big), op('='), box(0), txt(pr.small)];
      fields = [{ answer: String(a * pr.r), suffix: pr.small }];
      break;
    case 1: // 2 m 35 cm = □ cm
      expr = [n(a), txt(pr.big), n(b), txt(pr.small), op('='), box(0), txt(pr.small)];
      fields = [{ answer: String(a * pr.r + b), suffix: pr.small }];
      break;
    case 2: // 235 cm = □ m □ cm
      expr = [n(a * pr.r + b), txt(pr.small), op('='), box(0), txt(pr.big), box(1), txt(pr.small)];
      fields = [{ answer: String(a), suffix: pr.big }, { answer: String(b), suffix: pr.small }];
      break;
    default: // 4000 m = □ km
      expr = [n(a * pr.r), txt(pr.small), op('='), box(0), txt(pr.big)];
      fields = [{ answer: String(a), suffix: pr.big }];
  }
  return { view: 'expr', expr, fields, tag: `単位（${GROUP_NAME[pr.group]}）`, key: `u:${pr.big}${pr.small}${form}:${a}:${b}` };
}
