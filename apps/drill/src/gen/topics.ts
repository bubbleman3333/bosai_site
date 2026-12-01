/**
 * 問題の種類（トピック）・レベル（学年の目安つきのおすすめ設定）・細かい設定の項目。
 * 学年の目安は、文部科学省「小学校学習指導要領（平成 29 年告示）算数」の学年ごとの内容を参考にしています。
 */
import type { Rng } from '../lib/rng.ts';
import { genAdd, genBox, genDiv, genKuku, genMul, genSub, genSubTeens, type AddOpts, type BoxOpts, type DivOpts, type KukuOpts, type MulOpts, type SubOpts } from './arith.ts';
import { genDec, type DecOpts } from './decimal.ts';
import { genFrac, type FracOpts } from './fraction.ts';
import { genClock, genCompare, genMoney, genUnit, genWord, type ClockOpts, type CompareOpts, type MoneyOpts, type UnitOpts, type WordOpts } from './misc.ts';
import type { Problem } from './types.ts';

export type TopicId = 'add' | 'sub' | 'kuku' | 'mul' | 'div' | 'dec' | 'frac' | 'box' | 'word' | 'clock' | 'money' | 'cmp' | 'unit' | 'masu';
export type Layout = 'expr' | 'hissan';
type Opts = Record<string, unknown>;

/** 設定画面の部品（宣言だけ。画面は components/Options.tsx が描く） */
export type Control =
  | { key: string; label: string; type: 'select'; options: [string | number, string][] }
  | { key: string; label: string; type: 'radio'; options: [string, string][] }
  | { key: string; label: string; type: 'multi'; options: [string | number, string][] }
  | { key: string; label: string; type: 'check' };

export type Level = { id: string; name: string; grade: number; opts: Opts };

export type Topic = {
  id: TopicId;
  name: string;
  /** タブなどの短い名前 */
  short: string;
  /** 筆算にできるか */
  hissan?: boolean;
  /** 筆算が既定か */
  hissanDefault?: boolean;
  levels: Level[];
  controls: Control[];
  gen?: (rng: Rng, o: Opts, layout: Layout, index: number) => Problem;
  /** 説明・注意（画面に小さく出す） */
  note?: string;
};

const DIG: [number, string][] = [[1, '1けた'], [2, '2けた'], [3, '3けた'], [4, '4けた']];
const CARRY = (word: string): [string, string][] => [['any', 'どちらも'], ['none', `${word}なし`], ['must', `${word}あり`]];

export const TOPICS: Topic[] = [
  {
    id: 'add',
    name: 'たし算',
    short: 'たし算',
    hissan: true,
    levels: [
      { id: 'add-1a', name: '1けた＋1けた（くり上がりなし）', grade: 1, opts: { da: 1, db: 1, carry: 'none' } },
      { id: 'add-1b', name: '1けた＋1けた（くり上がりあり）', grade: 1, opts: { da: 1, db: 1, carry: 'must' } },
      { id: 'add-1c', name: '1けた＋1けた（まぜて）', grade: 1, opts: { da: 1, db: 1, carry: 'any' } },
      { id: 'add-2a', name: '2けた＋1けた', grade: 2, opts: { da: 2, db: 1, carry: 'any' } },
      { id: 'add-2b', name: '2けた＋2けた（くり上がりなし）', grade: 2, opts: { da: 2, db: 2, carry: 'none' } },
      { id: 'add-2c', name: '2けた＋2けた（くり上がりあり）', grade: 2, opts: { da: 2, db: 2, carry: 'must' } },
      { id: 'add-3a', name: '3けた＋3けた', grade: 3, opts: { da: 3, db: 3, carry: 'any' } },
      { id: 'add-3b', name: '4けた＋4けた', grade: 3, opts: { da: 4, db: 4, carry: 'any' } },
    ],
    controls: [
      { key: 'da', label: 'たされる数', type: 'select', options: DIG },
      { key: 'db', label: 'たす数', type: 'select', options: DIG },
      { key: 'carry', label: 'くり上がり', type: 'radio', options: CARRY('くり上がり') },
    ],
    gen: (rng, o, layout) => genAdd(rng, o as AddOpts, layout),
  },
  {
    id: 'sub',
    name: 'ひき算',
    short: 'ひき算',
    hissan: true,
    levels: [
      { id: 'sub-1a', name: '1けた − 1けた（10まで）', grade: 1, opts: { da: 1, db: 1, borrow: 'none', teens: false } },
      { id: 'sub-1b', name: '十いくつ − 1けた（くり下がりあり）', grade: 1, opts: { da: 2, db: 1, borrow: 'must', teens: true } },
      { id: 'sub-1c', name: '十いくつ − 1けた（まぜて）', grade: 1, opts: { da: 2, db: 1, borrow: 'any', teens: true } },
      { id: 'sub-2a', name: '2けた − 2けた（くり下がりなし）', grade: 2, opts: { da: 2, db: 2, borrow: 'none', teens: false } },
      { id: 'sub-2b', name: '2けた − 2けた（くり下がりあり）', grade: 2, opts: { da: 2, db: 2, borrow: 'must', teens: false } },
      { id: 'sub-3a', name: '3けた − 3けた', grade: 3, opts: { da: 3, db: 3, borrow: 'any', teens: false } },
      { id: 'sub-3b', name: '4けた − 4けた', grade: 3, opts: { da: 4, db: 4, borrow: 'any', teens: false } },
    ],
    controls: [
      { key: 'teens', label: '十いくつ − 1けた（1年生）', type: 'check' },
      { key: 'da', label: 'ひかれる数', type: 'select', options: DIG },
      { key: 'db', label: 'ひく数', type: 'select', options: DIG },
      { key: 'borrow', label: 'くり下がり', type: 'radio', options: CARRY('くり下がり') },
    ],
    gen: (rng, o, layout) => ((o as { teens?: boolean }).teens ? genSubTeens(rng, o as SubOpts) : genSub(rng, o as SubOpts, layout)),
  },
  {
    id: 'kuku',
    name: '九九',
    short: '九九',
    levels: [
      { id: 'kuku-25', name: '2・5のだん', grade: 2, opts: { dans: [2, 5], order: 'random' } },
      { id: 'kuku-34', name: '3・4のだん', grade: 2, opts: { dans: [3, 4], order: 'random' } },
      { id: 'kuku-67', name: '6・7のだん', grade: 2, opts: { dans: [6, 7], order: 'random' } },
      { id: 'kuku-891', name: '8・9・1のだん', grade: 2, opts: { dans: [1, 8, 9], order: 'random' } },
      { id: 'kuku-all', name: 'ぜんぶのだん（ばらばら）', grade: 2, opts: { dans: [1, 2, 3, 4, 5, 6, 7, 8, 9], order: 'random' } },
      { id: 'kuku-up', name: 'ぜんぶのだん（じゅんばん）', grade: 2, opts: { dans: [1, 2, 3, 4, 5, 6, 7, 8, 9], order: 'up' } },
    ],
    controls: [
      { key: 'dans', label: 'だん', type: 'multi', options: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [d, `${d}`]) },
      { key: 'order', label: 'ならび', type: 'radio', options: [['random', 'ばらばら'], ['up', 'じゅんばん'], ['down', 'ぎゃく']] },
    ],
    gen: (rng, o, _l, i) => genKuku(rng, o as KukuOpts, i),
  },
  {
    id: 'mul',
    name: 'かけ算（2けた以上）',
    short: 'かけ算',
    hissan: true,
    hissanDefault: true,
    levels: [
      { id: 'mul-21', name: '2けた×1けた', grade: 3, opts: { da: 2, db: 1 } },
      { id: 'mul-31', name: '3けた×1けた', grade: 3, opts: { da: 3, db: 1 } },
      { id: 'mul-22', name: '2けた×2けた', grade: 3, opts: { da: 2, db: 2 } },
      { id: 'mul-32', name: '3けた×2けた', grade: 3, opts: { da: 3, db: 2 } },
      { id: 'mul-33', name: '3けた×3けた', grade: 4, opts: { da: 3, db: 3 } },
    ],
    controls: [
      { key: 'da', label: 'かけられる数', type: 'select', options: DIG },
      { key: 'db', label: 'かける数', type: 'select', options: DIG.slice(0, 3) },
    ],
    gen: (rng, o, layout) => genMul(rng, o as MulOpts, layout),
  },
  {
    id: 'div',
    name: 'わり算',
    short: 'わり算',
    hissan: true,
    levels: [
      { id: 'div-k0', name: '九九でとけるわり算（あまりなし）', grade: 3, opts: { range: 'kuku', da: 2, db: 1, rem: 'none' } },
      { id: 'div-k1', name: 'あまりのあるわり算', grade: 3, opts: { range: 'kuku', da: 2, db: 1, rem: 'some' } },
      { id: 'div-k2', name: '九九の範囲（あまり まぜて）', grade: 3, opts: { range: 'kuku', da: 2, db: 1, rem: 'mix' } },
      { id: 'div-21', name: '2けた÷1けた', grade: 4, opts: { range: 'custom', da: 2, db: 1, rem: 'mix' } },
      { id: 'div-31', name: '3けた÷1けた', grade: 4, opts: { range: 'custom', da: 3, db: 1, rem: 'mix' } },
      { id: 'div-22', name: '2けた÷2けた', grade: 4, opts: { range: 'custom', da: 2, db: 2, rem: 'mix' } },
      { id: 'div-32', name: '3けた÷2けた', grade: 4, opts: { range: 'custom', da: 3, db: 2, rem: 'mix' } },
    ],
    controls: [
      { key: 'range', label: 'はんい', type: 'radio', options: [['kuku', '九九の範囲'], ['custom', 'けたを決める']] },
      { key: 'da', label: 'わられる数', type: 'select', options: DIG },
      { key: 'db', label: 'わる数', type: 'select', options: DIG.slice(0, 3) },
      { key: 'rem', label: 'あまり', type: 'radio', options: [['none', 'わり切れる'], ['some', 'あまりあり'], ['mix', 'まぜて']] },
    ],
    gen: (rng, o, layout) => genDiv(rng, o as DivOpts, layout),
  },
  {
    id: 'dec',
    name: '小数',
    short: '小数',
    hissan: true,
    levels: [
      { id: 'dec-3a', name: '小数のたし算（1/10の位）', grade: 3, opts: { kind: 'add', places: 1, intDigits: 1 } },
      { id: 'dec-3b', name: '小数のひき算（1/10の位）', grade: 3, opts: { kind: 'sub', places: 1, intDigits: 1 } },
      { id: 'dec-4a', name: '小数のたし算（1/100の位）', grade: 4, opts: { kind: 'add', places: 2, intDigits: 2 } },
      { id: 'dec-4b', name: '小数のひき算（1/100の位）', grade: 4, opts: { kind: 'sub', places: 2, intDigits: 2 } },
      { id: 'dec-4c', name: '小数×整数', grade: 4, opts: { kind: 'mulInt', places: 1, intDigits: 1 } },
      { id: 'dec-4d', name: '小数÷整数（わり切れる）', grade: 4, opts: { kind: 'divInt', places: 1, intDigits: 1 } },
      { id: 'dec-5a', name: '小数×小数', grade: 5, opts: { kind: 'mulDec', places: 1, intDigits: 1 } },
      { id: 'dec-5b', name: '小数÷小数（わり切れる）', grade: 5, opts: { kind: 'divDec', places: 1, intDigits: 1 } },
    ],
    controls: [
      { key: 'kind', label: '計算', type: 'select', options: [['add', 'たし算'], ['sub', 'ひき算'], ['mulInt', '小数×整数'], ['divInt', '小数÷整数'], ['mulDec', '小数×小数'], ['divDec', '小数÷小数']] },
      { key: 'places', label: '小数点以下', type: 'radio', options: [['1', '1けた'], ['2', '2けた']] },
      { key: 'intDigits', label: '整数部分', type: 'radio', options: [['1', '1けた'], ['2', '2けた']] },
    ],
    gen: (rng, o, layout) => genDec(rng, { ...(o as DecOpts), places: Number(o.places), intDigits: Number(o.intDigits) }, layout),
    note: '筆算は、たし算・ひき算（小数点をそろえる）と、かけ算に対応しています。',
  },
  {
    id: 'frac',
    name: '分数',
    short: '分数',
    levels: [
      { id: 'frac-3a', name: '分数のたし算（同じ分母・1まで）', grade: 3, opts: { kind: 'addSame', improper: false, mixed: false } },
      { id: 'frac-3b', name: '分数のひき算（同じ分母・1まで）', grade: 3, opts: { kind: 'subSame', improper: false, mixed: false } },
      { id: 'frac-4a', name: '同じ分母のたし算（帯分数）', grade: 4, opts: { kind: 'addSame', improper: true, mixed: true } },
      { id: 'frac-4b', name: '同じ分母のひき算（帯分数）', grade: 4, opts: { kind: 'subSame', improper: true, mixed: true } },
      { id: 'frac-5a', name: '約分', grade: 5, opts: { kind: 'reduce', improper: false, mixed: false } },
      { id: 'frac-5b', name: '通分', grade: 5, opts: { kind: 'common', improper: false, mixed: false } },
      { id: 'frac-5c', name: 'ちがう分母のたし算', grade: 5, opts: { kind: 'addDiff', improper: false, mixed: false } },
      { id: 'frac-5d', name: 'ちがう分母のひき算', grade: 5, opts: { kind: 'subDiff', improper: false, mixed: false } },
      { id: 'frac-6a', name: '分数のかけ算', grade: 6, opts: { kind: 'mul', improper: false, mixed: false } },
      { id: 'frac-6b', name: '分数のわり算', grade: 6, opts: { kind: 'div', improper: false, mixed: false } },
    ],
    controls: [
      { key: 'kind', label: '計算', type: 'select', options: [['addSame', 'たし算（同じ分母）'], ['subSame', 'ひき算（同じ分母）'], ['reduce', '約分'], ['common', '通分'], ['addDiff', 'たし算（ちがう分母）'], ['subDiff', 'ひき算（ちがう分母）'], ['mul', 'かけ算'], ['div', 'わり算']] },
      { key: 'improper', label: '1 より大きい分数も', type: 'check' },
      { key: 'mixed', label: '帯分数で表す', type: 'check' },
    ],
    gen: (rng, o) => genFrac(rng, o as FracOpts),
    note: '答えは約分して書きます。1 より大きい答えは、帯分数（1と2/3）でも仮分数（5/3）でも正解です。',
  },
  {
    id: 'box',
    name: '□を使った式',
    short: '□の式',
    levels: [
      { id: 'box-3a', name: '□を使ったたし算・ひき算（20まで）', grade: 3, opts: { ops: ['+', '-'], max: 20 } },
      { id: 'box-3b', name: '□を使ったたし算・ひき算（100まで）', grade: 3, opts: { ops: ['+', '-'], max: 100 } },
      { id: 'box-3c', name: '□を使ったかけ算・わり算', grade: 3, opts: { ops: ['×', '÷'], max: 100 } },
      { id: 'box-3d', name: '□を使った式（ぜんぶ）', grade: 3, opts: { ops: ['+', '-', '×', '÷'], max: 100 } },
    ],
    controls: [
      { key: 'ops', label: '計算', type: 'multi', options: [['+', 'たし算'], ['-', 'ひき算'], ['×', 'かけ算'], ['÷', 'わり算']] },
      { key: 'max', label: '数の大きさ', type: 'select', options: [[20, '20まで'], [100, '100まで'], [1000, '1000まで']] },
    ],
    gen: (rng, o) => genBox(rng, o as BoxOpts),
  },
  {
    id: 'word',
    name: '文章題',
    short: '文章題',
    levels: [
      { id: 'word-1', name: 'たし算・ひき算（10まで）', grade: 1, opts: { ops: ['+', '-'], max: 10 } },
      { id: 'word-2a', name: 'たし算・ひき算（100まで）', grade: 2, opts: { ops: ['+', '-'], max: 100 } },
      { id: 'word-2b', name: 'かけ算', grade: 2, opts: { ops: ['×'], max: 100 } },
      { id: 'word-3a', name: 'わり算', grade: 3, opts: { ops: ['÷'], max: 100 } },
      { id: 'word-3b', name: 'あまりのあるわり算', grade: 3, opts: { ops: ['r'], max: 100 } },
      { id: 'word-3c', name: 'いろいろ（＋−×÷）', grade: 3, opts: { ops: ['+', '-', '×', '÷'], max: 100 } },
    ],
    controls: [
      { key: 'ops', label: '計算', type: 'multi', options: [['+', 'たし算'], ['-', 'ひき算'], ['×', 'かけ算'], ['÷', 'わり算'], ['r', 'あまりのあるわり算']] },
      { key: 'max', label: '数の大きさ（たし算・ひき算）', type: 'select', options: [[10, '10まで'], [20, '20まで'], [100, '100まで'], [1000, '1000まで']] },
    ],
    gen: (rng, o) => genWord(rng, o as WordOpts),
  },
  {
    id: 'clock',
    name: '時計の読み方',
    short: '時計',
    levels: [
      { id: 'clock-1a', name: 'なん時', grade: 1, opts: { level: 'hour', mode: 'read' } },
      { id: 'clock-1b', name: 'なん時・なん時半', grade: 1, opts: { level: 'half', mode: 'read' } },
      { id: 'clock-2a', name: '5分きざみ', grade: 2, opts: { level: 'five', mode: 'read' } },
      { id: 'clock-2b', name: '1分きざみ', grade: 2, opts: { level: 'minute', mode: 'read' } },
      { id: 'clock-3a', name: '○分後の時こく', grade: 3, opts: { level: 'five', mode: 'after' } },
    ],
    controls: [
      { key: 'level', label: '読む細かさ', type: 'radio', options: [['hour', 'なん時'], ['half', 'なん時半'], ['five', '5分きざみ'], ['minute', '1分きざみ']] },
      { key: 'mode', label: '問題', type: 'radio', options: [['read', '時計を読む'], ['after', '○分後の時こく']] },
    ],
    gen: (rng, o) => genClock(rng, o as ClockOpts),
  },
  {
    id: 'money',
    name: 'お金の計算',
    short: 'お金',
    levels: [
      { id: 'money-1', name: 'こうか（100円まで）', grade: 1, opts: { level: 'small', mode: 'count' } },
      { id: 'money-2a', name: 'こうか（1000円まで）', grade: 2, opts: { level: 'coins', mode: 'count' } },
      { id: 'money-2b', name: 'おつり（100円・1000円）', grade: 2, opts: { level: 'coins', mode: 'change' } },
      { id: 'money-3a', name: 'おさつも入れて', grade: 3, opts: { level: 'bills', mode: 'count' } },
      { id: 'money-3b', name: 'おつり（おさつ）', grade: 3, opts: { level: 'bills', mode: 'change' } },
    ],
    controls: [
      { key: 'level', label: 'お金', type: 'radio', options: [['small', '1〜50円玉'], ['coins', 'こうかぜんぶ'], ['bills', 'おさつも']] },
      { key: 'mode', label: '問題', type: 'radio', options: [['count', 'いくら？'], ['change', 'おつり']] },
    ],
    gen: (rng, o) => genMoney(rng, o as MoneyOpts),
    note: 'お金の絵は、本物の硬貨・紙幣とは別の簡単な図です。学年は、数の計算の活用としての目安です。',
  },
  {
    id: 'cmp',
    name: '数の大小',
    short: '大小',
    levels: [
      { id: 'cmp-1a', name: '10までの数', grade: 1, opts: { range: '10' } },
      { id: 'cmp-1b', name: '100までの数', grade: 1, opts: { range: '100' } },
      { id: 'cmp-2a', name: '1000までの数', grade: 2, opts: { range: '1000' } },
      { id: 'cmp-2b', name: '10000までの数', grade: 2, opts: { range: '10000' } },
      { id: 'cmp-4a', name: '大きな数（万・億）', grade: 4, opts: { range: 'oku' } },
      { id: 'cmp-4b', name: '小数', grade: 4, opts: { range: 'dec' } },
      { id: 'cmp-5a', name: '分数（ちがう分母）', grade: 5, opts: { range: 'frac' } },
    ],
    controls: [{ key: 'range', label: '数', type: 'select', options: [['10', '10まで'], ['100', '100まで'], ['1000', '1000まで'], ['10000', '10000まで'], ['oku', '万・億'], ['dec', '小数'], ['frac', '分数']] }],
    gen: (rng, o) => genCompare(rng, o as CompareOpts),
    note: '□に ＞・＜・＝ を書きます。',
  },
  {
    id: 'unit',
    name: '単位の換算',
    short: '単位',
    levels: [
      { id: 'unit-2a', name: '長さ（mm・cm・m）', grade: 2, opts: { groups: ['length'] } },
      { id: 'unit-2b', name: 'かさ（mL・dL・L）', grade: 2, opts: { groups: ['volume'] } },
      { id: 'unit-3a', name: '長さ（km・m）', grade: 3, opts: { groups: ['km'] } },
      { id: 'unit-3b', name: '重さ（g・kg・t）', grade: 3, opts: { groups: ['weight'] } },
      { id: 'unit-3c', name: '時間（秒・分・時間）', grade: 3, opts: { groups: ['time'] } },
      { id: 'unit-3d', name: 'いろいろ', grade: 3, opts: { groups: ['length', 'km', 'volume', 'weight', 'time'] } },
    ],
    controls: [{ key: 'groups', label: '単位', type: 'multi', options: [['length', 'mm・cm・m'], ['km', 'km・m'], ['volume', 'mL・dL・L'], ['weight', 'g・kg・t'], ['time', '秒・分・時間']] }],
    gen: (rng, o) => genUnit(rng, o as UnitOpts),
  },
  {
    id: 'masu',
    name: '漢字・ひらがな練習（マス目）',
    short: 'マス目',
    levels: [],
    controls: [],
  },
];

export const topicById = (id: string): Topic => TOPICS.find((t) => t.id === id) ?? TOPICS[0];
export const ALL_LEVELS = TOPICS.flatMap((t) => t.levels.map((l) => ({ ...l, topic: t.id })));
export const levelById = (id: string) => ALL_LEVELS.find((l) => l.id === id);

/** 今の設定にぴったり合うレベル（無ければ undefined = カスタム） */
export function matchLevel(t: Topic, o: Opts): Level | undefined {
  const norm = (v: unknown): string => (Array.isArray(v) ? JSON.stringify([...v].map(String).sort()) : String(v));
  return t.levels.find((l) => Object.keys(l.opts).every((k) => norm(l.opts[k]) === norm(o[k])));
}

export const GRADES = [1, 2, 3, 4, 5, 6] as const;
export const GUIDELINE_SOURCE = '文部科学省「小学校学習指導要領（平成29年告示）」算数';
