/**
 * サイズの換算（靴・服・指輪・帽子）。どれも「目安」。メーカー・ブランド・木型で実際の大きさは違う。
 * 表にない値は、いちばん近い行を示す。表の範囲から外れた値は「範囲外」として結果を出さない。
 */
import { normalizeInput, readInput } from './format.ts';
import { toNumber } from './rational.ts';

export type SizeColumn = { id: string; name: string; numeric?: boolean; unit?: string };
export type SizeTable = { id: string; name: string; columns: SizeColumn[]; rows: string[][]; note: string };

export type Lookup =
  | { status: 'exact' | 'nearest'; row: number; value: number | string }
  | { status: 'below' | 'above'; min: string; max: string }
  | { status: 'invalid' | 'empty' };

const SHOE_NOTE = '靴のサイズは足の長さ（cm）が基準の目安です。US・UK・EU の表記はメーカー（Nike・adidas・New Balance など）や木型で 0.5〜1 サイズずれることがあります。';

export const SHOES: SizeTable[] = [
  {
    id: 'men',
    name: 'メンズ',
    note: SHOE_NOTE,
    columns: [
      { id: 'jp', name: '日本（cm）', numeric: true, unit: 'cm' },
      { id: 'us', name: 'US', numeric: true },
      { id: 'uk', name: 'UK', numeric: true },
      { id: 'eu', name: 'EU', numeric: true },
    ],
    rows: [
      ['23.5', '5.5', '5', '38'],
      ['24', '6', '5.5', '38.5'],
      ['24.5', '6.5', '6', '39'],
      ['25', '7', '6', '40'],
      ['25.5', '7.5', '6.5', '40.5'],
      ['26', '8', '7', '41'],
      ['26.5', '8.5', '7.5', '42'],
      ['27', '9', '8', '42.5'],
      ['27.5', '9.5', '8.5', '43'],
      ['28', '10', '9', '44'],
      ['28.5', '10.5', '9.5', '44.5'],
      ['29', '11', '10', '45'],
      ['29.5', '11.5', '10.5', '45.5'],
      ['30', '12', '11', '46'],
      ['31', '13', '12', '47.5'],
      ['32', '14', '13', '48.5'],
    ],
  },
  {
    id: 'women',
    name: 'レディース',
    note: SHOE_NOTE,
    columns: [
      { id: 'jp', name: '日本（cm）', numeric: true, unit: 'cm' },
      { id: 'us', name: 'US', numeric: true },
      { id: 'uk', name: 'UK', numeric: true },
      { id: 'eu', name: 'EU', numeric: true },
    ],
    rows: [
      ['21.5', '4.5', '2', '35'],
      ['22', '5', '2.5', '35.5'],
      ['22.5', '5.5', '3', '36'],
      ['23', '6', '3.5', '36.5'],
      ['23.5', '6.5', '4', '37.5'],
      ['24', '7', '4.5', '38'],
      ['24.5', '7.5', '5', '38.5'],
      ['25', '8', '5.5', '39'],
      ['25.5', '8.5', '6', '40'],
      ['26', '9', '6.5', '40.5'],
      ['26.5', '9.5', '7', '41'],
      ['27', '10', '7.5', '42'],
    ],
  },
  {
    id: 'kids',
    name: 'キッズ・ベビー',
    note: `${SHOE_NOTE} US のキッズは C（幼児）と Y（子ども）で数え直します。`,
    columns: [
      { id: 'jp', name: '日本（cm）', numeric: true, unit: 'cm' },
      { id: 'us', name: 'US' },
      { id: 'uk', name: 'UK' },
      { id: 'eu', name: 'EU', numeric: true },
    ],
    rows: [
      ['10', '2C', '1.5', '17'],
      ['11', '4C', '3.5', '19'],
      ['12', '5C', '4.5', '20'],
      ['13', '7C', '6', '22'],
      ['14', '8C', '7', '23.5'],
      ['15', '9C', '8', '25'],
      ['16', '10C', '9', '26.5'],
      ['17', '11C', '10', '27.5'],
      ['18', '12C', '11', '29'],
      ['19', '13C', '12', '30.5'],
      ['20', '1Y', '13', '32'],
      ['21', '2Y', '1', '33'],
      ['22', '3Y', '2', '34.5'],
      ['23', '4Y', '3', '36'],
    ],
  },
];

const CLOTH_NOTE = '服のサイズは目安です。ブランドや国（同じ EU でもイタリアは 2 大きい表記）、形（タイト・オーバーサイズ）で合う大きさが変わるので、着丈や胸囲の実寸も確かめてください。';

export const CLOTHES: SizeTable[] = [
  {
    id: 'women',
    name: 'レディース（トップス・ワンピース）',
    note: CLOTH_NOTE,
    columns: [
      { id: 'jp', name: '日本（号）' },
      { id: 'jpl', name: '日本（S・M・L）' },
      { id: 'intl', name: '国際表記' },
      { id: 'us', name: 'US', numeric: true },
      { id: 'uk', name: 'UK', numeric: true },
      { id: 'eu', name: 'EU（仏・独）', numeric: true },
      { id: 'bust', name: 'バスト（cm）', numeric: true, unit: 'cm' },
    ],
    rows: [
      ['5号', 'SS', 'XS', '0', '4', '34', '77'],
      ['7号', 'S', 'S', '2', '6', '36', '80'],
      ['9号', 'M', 'M', '4', '8', '38', '83'],
      ['11号', 'L', 'L', '6', '10', '40', '86'],
      ['13号', 'LL', 'XL', '8', '12', '42', '89'],
      ['15号', '3L', 'XXL', '10', '14', '44', '92'],
      ['17号', '4L', '3XL', '12', '16', '46', '96'],
    ],
  },
  {
    id: 'men',
    name: 'メンズ（シャツ・ジャケット）',
    note: `${CLOTH_NOTE} 海外のメンズは日本より 1 サイズ大きめのことが多く、日本の M は US の S くらいです。`,
    columns: [
      { id: 'jp', name: '日本' },
      { id: 'us', name: 'US・国際表記' },
      { id: 'eu', name: 'EU', numeric: true },
      { id: 'inch', name: '胸囲（インチ）', numeric: true, unit: 'in' },
      { id: 'chest', name: '胸囲（cm）', numeric: true, unit: 'cm' },
    ],
    rows: [
      ['S', 'XS', '44', '33', '84'],
      ['M', 'S', '46', '36', '92'],
      ['L', 'M', '48', '39', '100'],
      ['LL（XL）', 'L', '50', '42', '108'],
      ['3L（XXL）', 'XL', '52', '46', '116'],
      ['4L（3XL）', 'XXL', '54', '49', '124'],
    ],
  },
  {
    id: 'waist',
    name: 'パンツ（ウエスト）',
    note: 'ジーンズの W はウエストのインチ（1 インチ = 2.54 cm）。日本のサイズは男性用の目安です。股上の深さで実際にはく位置が変わります。',
    columns: [
      { id: 'w', name: 'W（インチ）', numeric: true, unit: 'in' },
      { id: 'cm', name: 'ウエスト（cm）', numeric: true, unit: 'cm' },
      { id: 'jp', name: '日本（目安）' },
    ],
    rows: [26, 27, 28, 29, 30, 31, 32, 33, 34, 36, 38, 40, 42].map((w) => {
      const cm = Math.round(w * 2.54 * 10) / 10;
      const jp = cm < 72 ? 'XS' : cm < 77 ? 'S' : cm < 82 ? 'M' : cm < 88 ? 'L' : cm < 96 ? 'LL' : '3L';
      return [String(w), String(cm), jp];
    }),
  },
];

const norm = (s: string) =>
  normalizeInput(s)
    .toUpperCase()
    .replace(/号$/, '')
    .replace(/[（(].*?[）)]/g, '')
    .replace(/\s+/g, '')
    .replace(/^SIZE/, '');

const numOf = (s: string): number | null => {
  const r = readInput(s);
  return r.ok ? toNumber(r.value) : null;
};

/** 表の 1 列で値を探す。数値の列は、いちばん近い行（表の範囲 ±半ステップまで） */
export function lookup(t: SizeTable, colId: string, raw: string): Lookup {
  const ci = t.columns.findIndex((c) => c.id === colId);
  if (ci < 0) return { status: 'invalid' };
  const col = t.columns[ci];
  const s = raw.trim();
  if (!s) return { status: 'empty' };
  const values = t.rows.map((r) => r[ci]);
  const key = norm(s);
  const tokens = (v: string) => [norm(v), ...v.split(/[（()）・/]/).map(norm).filter(Boolean)];
  const exact = values.findIndex((v) => tokens(v).includes(key));
  if (exact >= 0) return { status: 'exact', row: exact, value: values[exact] };
  if (!col.numeric) return { status: 'invalid' };
  const x = numOf(s);
  if (x === null) return { status: 'invalid' };
  const nums = values.map(Number);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const sorted = [...nums].sort((a, b) => a - b);
  const stepLo = sorted[1] - sorted[0];
  const stepHi = sorted[sorted.length - 1] - sorted[sorted.length - 2];
  if (x < min - stepLo / 2) return { status: 'below', min: values[nums.indexOf(min)], max: values[nums.indexOf(max)] };
  if (x > max + stepHi / 2) return { status: 'above', min: values[nums.indexOf(min)], max: values[nums.indexOf(max)] };
  let best = 0;
  for (let i = 1; i < nums.length; i++) {
    const d = Math.abs(nums[i] - x);
    const bd = Math.abs(nums[best] - x);
    // 同じ近さなら大きいほう（靴・服は小さいときつい）
    if (d < bd - 1e-9 || (Math.abs(d - bd) < 1e-9 && nums[i] > nums[best])) best = i;
  }
  return { status: Math.abs(nums[best] - x) < 1e-9 ? 'exact' : 'nearest', row: best, value: x };
}

// ---- 指輪（内周から計算） ----

export const RING_NOTE =
  '指輪のサイズは内周（mm）が基準です。日本の号数は「内周 ≈ 号数 + 40 mm」、US は内径 11.63 mm から 1 サイズごとに約 0.8128 mm、UK は内周 37.8 mm の A から 1 文字ごとに 1.25 mm、EU（ISO 8653）は内周の mm の数。ブランドによって 0.5〜1 号ずれることがあります。';

export const RING_SYSTEMS = [
  { id: 'jp', name: '日本（号）' },
  { id: 'us', name: 'US' },
  { id: 'uk', name: 'UK' },
  { id: 'eu', name: 'EU（ISO）' },
  { id: 'circ', name: '内周（mm）' },
  { id: 'dia', name: '内径（mm）' },
] as const;
export type RingSystem = (typeof RING_SYSTEMS)[number]['id'];

export const RING_MIN_CIRC = 41; // 日本 1 号
export const RING_MAX_CIRC = 70; // 日本 30 号
const US_BASE_DIA = 11.63;
const US_STEP_DIA = 0.8128;
const UK_BASE = 37.8;
const UK_STEP = 1.25;
const UK_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const round = (x: number, step: number) => Math.round(x / step) * step;
const fmt = (x: number, d = 1) => String(Number(x.toFixed(d)));

export type RingResult = { status: 'ok'; circ: number; dia: number; jp: string; us: string; uk: string; eu: string } | { status: 'below' | 'above' | 'invalid' | 'empty' };

function ukToCirc(s: string): number | null {
  const m = /^([A-Z])\s*(½|1\/2|\.5)?$/.exec(normalizeInput(s).toUpperCase().replace(/\s+/g, ''));
  if (!m) return null;
  return UK_BASE + (UK_LETTERS.indexOf(m[1]) + (m[2] ? 0.5 : 0)) * UK_STEP;
}

/** 指輪のサイズを内周（mm）にする */
export function ringToCirc(sys: RingSystem, raw: string): number | null {
  if (sys === 'uk') return ukToCirc(raw);
  const x = numOf(raw.replace(/号/, ''));
  if (x === null || !(x > 0 || (sys === 'us' && x >= 0))) return null;
  if (sys === 'jp') return 40 + x;
  if (sys === 'us') return Math.PI * (US_BASE_DIA + US_STEP_DIA * x);
  if (sys === 'eu' || sys === 'circ') return x;
  return Math.PI * x;
}

export function ringConvert(sys: RingSystem, raw: string): RingResult {
  if (!raw.trim()) return { status: 'empty' };
  const circ = ringToCirc(sys, raw);
  if (circ === null || !Number.isFinite(circ)) return { status: 'invalid' };
  if (circ < RING_MIN_CIRC - 0.5) return { status: 'below' };
  if (circ > RING_MAX_CIRC + 0.5) return { status: 'above' };
  const dia = circ / Math.PI;
  const jp = Math.round(circ - 40);
  const us = round((dia - US_BASE_DIA) / US_STEP_DIA, 0.25);
  const ukIdx = round((circ - UK_BASE) / UK_STEP, 0.5);
  const ukL = UK_LETTERS[Math.min(25, Math.max(0, Math.floor(ukIdx)))];
  const uk = ukIdx > 25.5 ? `Z+${fmt(ukIdx - 25, 1)}` : `${ukL}${ukIdx % 1 ? '½' : ''}`;
  return { status: 'ok', circ, dia, jp: `${Math.max(1, Math.min(30, jp))}号`, us: fmt(us, 2), uk, eu: String(Math.round(circ)) };
}

// ---- 帽子（頭囲から計算） ----

export const HAT_NOTE = '帽子のサイズは頭まわり（cm）が基準です。US のサイズは頭囲（インチ）÷ π を 1/8 刻みにしたもの（7 1/8 など）、UK は US より 1/8 小さい表記です。日本の S・M・L は目安で、メーカーによって違います。';
export const HAT_SYSTEMS = [
  { id: 'cm', name: '頭囲（cm）' },
  { id: 'us', name: 'US（7 1/8 など）' },
  { id: 'uk', name: 'UK' },
  { id: 'jp', name: '日本（S・M・L）' },
] as const;
export type HatSystem = (typeof HAT_SYSTEMS)[number]['id'];
export const HAT_MIN = 50;
export const HAT_MAX = 66;
const JP_HAT: [string, number, number][] = [
  ['SS', 52, 53],
  ['S', 54, 55],
  ['M', 56, 57],
  ['L', 58, 59],
  ['LL（XL）', 60, 61],
  ['3L（XXL）', 62, 63],
  ['4L', 64, 65],
];

function eighths(x: number): string {
  const e = Math.round(x * 8);
  const w = Math.floor(e / 8);
  const r = e % 8;
  if (!r) return String(w);
  const g = r % 4 === 0 ? 4 : r % 2 === 0 ? 2 : 1;
  return `${w} ${r / g}/${8 / g}`;
}

export type HatResult = { status: 'ok'; cm: number; us: string; uk: string; jp: string } | { status: 'below' | 'above' | 'invalid' | 'empty' };

export function hatConvert(sys: HatSystem, raw: string): HatResult {
  if (!raw.trim()) return { status: 'empty' };
  let cm: number | null = null;
  if (sys === 'jp') {
    const n = norm(raw);
    const row = JP_HAT.find(([k]) => norm(k) === n || norm(k).split(/[()（）]/)[0] === n);
    cm = row ? (row[1] + row[2]) / 2 + 0.5 : null;
  } else {
    const x = numOf(raw);
    if (x !== null && x > 0) cm = sys === 'cm' ? x : (x + (sys === 'uk' ? 1 / 8 : 0)) * Math.PI * 2.54;
  }
  if (cm === null || !Number.isFinite(cm)) return { status: 'invalid' };
  if (cm < HAT_MIN - 0.5) return { status: 'below' };
  if (cm > HAT_MAX + 0.5) return { status: 'above' };
  const usv = Math.round((cm / 2.54 / Math.PI) * 8) / 8;
  const jpRow = JP_HAT.find(([, lo, hi]) => cm! < hi + 1 && cm! >= lo) ?? (cm < 52 ? JP_HAT[0] : JP_HAT[JP_HAT.length - 1]);
  return { status: 'ok', cm, us: eighths(usv), uk: eighths(usv - 1 / 8), jp: jpRow[0] };
}

export const SIZE_KINDS = [
  { id: 'shoe', name: '靴' },
  { id: 'cloth', name: '服' },
  { id: 'ring', name: '指輪' },
  { id: 'hat', name: '帽子' },
] as const;
export type SizeKind = (typeof SIZE_KINDS)[number]['id'];
